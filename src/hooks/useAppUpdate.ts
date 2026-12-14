import { useEffect, useState, useCallback } from 'react';
import React from 'react';
import { RefreshCw, Download, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react';

export interface PwaUpdateStatus {
  needRefresh: boolean;
  offlineReady: boolean;
  updateAvailable: boolean;
  isUpdating: boolean;
  updateSuccess: boolean;
  error: string | null;
  versionInfo: {
    appVersion: string;
    buildTimestamp: string;
    swStatus: string;
    lastChecked: string;
  };
}

export function useAppUpdate() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [lastChecked, setLastChecked] = useState<string>(() => new Date().toLocaleTimeString());

  const appVersion = '1.2.0-anr1.1';
  const buildTimestamp = '2026-12-14 05:30';

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let updateInterval: number | null = null;

    navigator.serviceWorker.ready.then((reg) => {
      setSwRegistration(reg);

      updateInterval = window.setInterval(() => {
        void reg.update().catch(() => {});
        setLastChecked(new Date().toLocaleTimeString());
      }, 30 * 60 * 1000);

      reg.onupdatefound = () => {
        const installingWorker = reg.installing;
        if (!installingWorker) return;

        installingWorker.onstatechange = () => {
          if (installingWorker.state === 'installed') {
            if (navigator.serviceWorker.controller) {
              setUpdateAvailable(true);
              setNeedRefresh(true);
            } else {
              setOfflineReady(true);
            }
          }
        };
      };
    }).catch(() => {});

    return () => {
      if (updateInterval !== null) {
        clearInterval(updateInterval);
      }
    };
  }, []);

  const checkForUpdates = useCallback(async () => {
    try {
      setError(null);
      setLastChecked(new Date().toLocaleTimeString());
      if (swRegistration) {
        await swRegistration.update();
        if (swRegistration.waiting) {
          setUpdateAvailable(true);
          setNeedRefresh(true);
        }
      } else if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          setSwRegistration(reg);
          await reg.update();
          if (reg.waiting) {
            setUpdateAvailable(true);
            setNeedRefresh(true);
          }
        }
      }
    } catch {
      setError('Failed to check for updates');
    }
  }, [swRegistration]);

  const updateNow = useCallback(async () => {
    try {
      setIsUpdating(true);
      setError(null);

      if (typeof window !== 'undefined' && (window as unknown as { __africaCityEngine?: { exportSaveData?: () => unknown } }).__africaCityEngine) {
        const eng = (window as unknown as { __africaCityEngine: { exportSaveData: () => unknown } }).__africaCityEngine;
        if (typeof eng.exportSaveData === 'function') {
          eng.exportSaveData();
        }
      }

      if (swRegistration?.waiting) {
        swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }

      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloading) return;
        reloading = true;
        setIsUpdating(false);
        setUpdateSuccess(true);
        setTimeout(() => {
          window.location.reload();
        }, 600);
      });

      setTimeout(() => {
        if (!reloading) {
          reloading = true;
          setIsUpdating(false);
          setUpdateSuccess(true);
          window.location.reload();
        }
      }, 1500);
    } catch {
      setIsUpdating(false);
      setError('Update activation failed. Please reload manually.');
    }
  }, [swRegistration]);

  const dismissUpdate = useCallback(() => {
    setUpdateAvailable(false);
  }, []);

  const swStatus = swRegistration?.active
    ? 'Active & Versioned'
    : swRegistration?.installing
    ? 'Installing Update'
    : 'Registered';

  return {
    needRefresh,
    offlineReady,
    updateAvailable,
    isUpdating,
    updateSuccess,
    error,
    versionInfo: {
      appVersion,
      buildTimestamp,
      swStatus,
      lastChecked,
    },
    checkForUpdates,
    updateNow,
    dismissUpdate,
  };
}

export const UpdateBanner: React.FC<{
  updateState: ReturnType<typeof useAppUpdate>;
}> = ({ updateState }) => {
  const { updateAvailable, isUpdating, updateSuccess, error, updateNow, dismissUpdate } = updateState;

  if (!updateAvailable && !isUpdating && !updateSuccess && !error) return null;

  return React.createElement(
    'aside',
    {
      'aria-label': 'Application Update Notification',
      className: 'pointer-events-auto fixed top-3 left-1/2 z-50 -translate-x-1/2 w-[92%] max-w-md rounded-xl border border-[#f3b444]/40 bg-[#0d1117]/95 p-3 text-white shadow-2xl backdrop-blur-md select-none',
    },
    React.createElement(
      'div',
      { className: 'flex items-center gap-3' },
      React.createElement(
        'div',
        { className: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f3b444]/15 text-[#f3b444]' },
        updateSuccess
          ? React.createElement(CheckCircle2, { className: 'h-5 w-5 text-emerald-400' })
          : isUpdating
          ? React.createElement(RefreshCw, { className: 'h-5 w-5 animate-spin text-[#f3b444]' })
          : error
          ? React.createElement(AlertCircle, { className: 'h-5 w-5 text-rose-400' })
          : React.createElement(Download, { className: 'h-5 w-5 text-[#f3b444]' })
      ),
      React.createElement(
        'div',
        { className: 'flex-1 min-w-0' },
        React.createElement(
          'div',
          { className: 'flex items-center gap-2' },
          React.createElement(
            'span',
            { className: 'font-display text-xs font-bold uppercase tracking-wider text-[#f3b444]' },
            updateSuccess
              ? 'Update Successful'
              : isUpdating
              ? 'Applying Update...'
              : error
              ? 'Update Notice'
              : 'New Version Available'
          ),
          React.createElement(
            'span',
            { className: 'flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-white/70' },
            React.createElement(ShieldCheck, { className: 'h-2.5 w-2.5 text-emerald-400' }),
            'Save Protected'
          )
        ),
        React.createElement(
          'p',
          { className: 'mt-0.5 text-[11px] text-white/80 truncate' },
          updateSuccess
            ? 'Reloading AFRICA CITY with latest optimizations...'
            : isUpdating
            ? 'Safely flushing saves and loading new assets...'
            : error
            ? error
            : 'A new metropolitan update is ready for Mji Mkuu.'
        )
      ),
      !isUpdating &&
        !updateSuccess &&
        React.createElement(
          'div',
          { className: 'flex shrink-0 items-center gap-2' },
          React.createElement(
            'button',
            {
              type: 'button',
              onClick: dismissUpdate,
              className: 'rounded px-2 py-1 text-[11px] text-white/60 hover:bg-white/10 hover:text-white cursor-pointer',
            },
            'Later'
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              onClick: () => void updateNow(),
              className: 'rounded bg-[#f3b444] px-3 py-1 text-[11px] font-bold text-[#0d1117] hover:bg-[#e59a24] cursor-pointer shadow-md',
            },
            'Update Now'
          )
        )
    )
  );
};
