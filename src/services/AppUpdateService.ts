import { registerSW } from 'virtual:pwa-register';
import type { SaveData } from '../game/types';
import { SaveService } from './SaveService';

export interface AppUpdateSnapshot {
  needRefresh: boolean;
  offlineReady: boolean;
  updateAvailable: boolean;
  isUpdating: boolean;
  updateSuccess: boolean;
  error: string | null;
  swStatus: string;
  lastChecked: string;
}

type UpdateListener = (snapshot: AppUpdateSnapshot) => void;

const INITIAL_SNAPSHOT: AppUpdateSnapshot = {
  needRefresh: false,
  offlineReady: false,
  updateAvailable: false,
  isUpdating: false,
  updateSuccess: false,
  error: null,
  swStatus: 'Checking...',
  lastChecked: typeof Date !== 'undefined' ? new Date().toLocaleTimeString() : '',
};

class AppUpdateManager {
  private snapshot: AppUpdateSnapshot = { ...INITIAL_SNAPSHOT };
  private listeners = new Set<UpdateListener>();
  private registration: ServiceWorkerRegistration | null = null;
  private updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
  private initialized = false;
  private updateCheckTimer: number | null = null;
  private updatingPromise: Promise<void> | null = null;

  subscribe(listener: UpdateListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): AppUpdateSnapshot {
    return this.snapshot;
  }

  private emit(patch: Partial<AppUpdateSnapshot>): void {
    // Once an update is detected, never automatically clear updateAvailable/needRefresh
    const stickyUpdate = this.snapshot.updateAvailable || Boolean(patch.updateAvailable);
    const stickyRefresh = this.snapshot.needRefresh || Boolean(patch.needRefresh);
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      updateAvailable: stickyUpdate,
      needRefresh: stickyRefresh,
    };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  private deriveSwStatus(reg: ServiceWorkerRegistration | null): string {
    if (!reg) return 'Registered';
    if (reg.waiting) return 'Update Ready';
    if (reg.installing) return 'Downloading Update';
    if (reg.active) return 'Active & Versioned';
    return 'Registered';
  }

  private watchRegistration(reg: ServiceWorkerRegistration): void {
    this.registration = reg;

    const inspectWaitingOrInstalling = () => {
      if (reg.waiting) {
        this.emit({
          updateAvailable: true,
          needRefresh: true,
          offlineReady: false,
          swStatus: 'Update Ready',
        });
        return;
      }

      const installing = reg.installing;
      if (installing) {
        this.emit({ swStatus: 'Downloading Update' });
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            this.emit({
              updateAvailable: true,
              needRefresh: true,
              offlineReady: false,
              swStatus: 'Update Ready',
            });
          } else if (installing.state === 'installed') {
            this.emit({
              offlineReady: true,
              swStatus: 'Active & Versioned',
            });
          }
        });
      }
    };

    inspectWaitingOrInstalling();
    reg.addEventListener('updatefound', inspectWaitingOrInstalling);
    this.emit({ swStatus: this.deriveSwStatus(reg) });
  }

  init(): void {
    if (this.initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    this.initialized = true;

    try {
      this.updateSWFn = registerSW({
        immediate: true,
        onNeedRefresh: () => {
          this.emit({
            updateAvailable: true,
            needRefresh: true,
            offlineReady: false,
            swStatus: 'Update Ready',
          });
        },
        onOfflineReady: () => {
          this.emit({
            offlineReady: true,
            swStatus: this.deriveSwStatus(this.registration),
          });
        },
        onRegisteredSW: (_swUrl, reg) => {
          if (!reg) return;
          this.watchRegistration(reg);
          // Immediate check on launch so waiting/new deployments are caught fast
          void this.checkForUpdates();
        },
        onRegisterError: () => {
          this.emit({ swStatus: 'Offline / Standalone' });
        },
      });
    } catch {
      this.emit({ swStatus: 'Offline / Standalone' });
    }

    // Also attach to any existing registration immediately in case SW was registered before mount
    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (reg) {
          this.watchRegistration(reg);
          void reg.update().catch(() => {});
        }
      })
      .catch(() => {});

    const triggerCheck = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void this.checkForUpdates();
    };

    window.addEventListener('focus', triggerCheck);
    window.addEventListener('online', triggerCheck);
    document.addEventListener('visibilitychange', triggerCheck);

    // Check every 2 minutes while app is open
    this.updateCheckTimer = window.setInterval(() => {
      void this.checkForUpdates();
    }, 2 * 60 * 1000);
  }

  async checkForUpdates(): Promise<boolean> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return false;
    }
    try {
      this.emit({
        error: null,
        lastChecked: new Date().toLocaleTimeString(),
      });

      const reg = this.registration || (await navigator.serviceWorker.getRegistration()) || null;
      if (!reg) return this.snapshot.updateAvailable;

      if (!this.registration) {
        this.watchRegistration(reg);
      }

      await reg.update();

      if (reg.waiting) {
        this.emit({
          updateAvailable: true,
          needRefresh: true,
          swStatus: 'Update Ready',
        });
        return true;
      }

      this.emit({ swStatus: this.deriveSwStatus(reg) });
      return this.snapshot.updateAvailable;
    } catch {
      // Do not clear updateAvailable if an update was already detected
      this.emit({
        error: this.snapshot.updateAvailable ? 'Update ready — tap Update Now to install.' : null,
      });
      return this.snapshot.updateAvailable;
    }
  }

  async updateNow(): Promise<void> {
    if (this.updatingPromise) return this.updatingPromise;

    this.updatingPromise = (async () => {
      try {
        this.emit({
          isUpdating: true,
          error: null,
        });

        // Fast non-blocking save flush (bounded at 120ms so update reload stays instant)
        if (typeof window !== 'undefined') {
          const eng = (
            window as unknown as {
              __africaCityEngine?: { exportSaveData?: () => SaveData };
            }
          ).__africaCityEngine;
          if (eng && typeof eng.exportSaveData === 'function') {
            const snapshotData = eng.exportSaveData();
            await Promise.race([
              SaveService.saveGame(snapshotData).catch(() => {}),
              new Promise<void>((resolve) => window.setTimeout(resolve, 120)),
            ]);
          }
        }

        let reloaded = false;
        const performFastReload = () => {
          if (reloaded) return;
          reloaded = true;
          this.emit({
            isUpdating: false,
            updateSuccess: true,
            swStatus: 'Reloading...',
          });
          window.location.reload();
        };

        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.addEventListener('controllerchange', performFastReload, {
            once: true,
          });
        }

        const reg =
          this.registration ||
          ('serviceWorker' in navigator
            ? await navigator.serviceWorker.getRegistration().catch(() => undefined)
            : undefined);

        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }

        if (this.updateSWFn) {
          void this.updateSWFn(true).catch(() => {});
        }

        // Tight 350ms fallback ensures rapid reload even if controllerchange does not fire
        window.setTimeout(performFastReload, 350);
      } catch {
        this.updatingPromise = null;
        this.emit({
          isUpdating: false,
          error: 'Could not activate automatically. Tap Update Now to reload.',
        });
      }
    })();

    return this.updatingPromise;
  }

  // Only for automated tests to simulate a clean state
  _resetForTests(): void {
    if (this.updateCheckTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.updateCheckTimer);
      this.updateCheckTimer = null;
    }
    this.initialized = false;
    this.registration = null;
    this.updateSWFn = null;
    this.updatingPromise = null;
    this.snapshot = { ...INITIAL_SNAPSHOT };
  }
}

export const AppUpdateService = new AppUpdateManager();
