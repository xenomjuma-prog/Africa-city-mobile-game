import { SaveService } from '../../services/SaveService';
import type { DialogueMessage, StoryState } from '../../game/types';
import type { AFIMemoryStoreData, LegacyNpcMemoryMap } from '../types/AFITypes';
import { createEmptyAFIMemoryStore, sanitizeAFIMemoryStore, syncAFIMemoryToLegacyMap } from './MemoryMigration';

const AFI_STORAGE_KEY = 'africa_city_afi_memory_v1';

/**
 * Reuses existing SaveService / IndexedDB infrastructure without duplicating save databases.
 * Falls back cleanly to localStorage and in-memory state for headless / Node test environments.
 */
export class MemoryRepository {
  private memoryStore: AFIMemoryStoreData = createEmptyAFIMemoryStore();

  getStore(): AFIMemoryStoreData {
    return this.memoryStore;
  }

  replaceStore(
    raw: unknown,
    legacyMap?: LegacyNpcMemoryMap | null,
    story?: StoryState | null
  ): AFIMemoryStoreData {
    this.memoryStore = sanitizeAFIMemoryStore(raw, legacyMap, story);
    this.writeLocalCache(this.memoryStore);
    return this.memoryStore;
  }

  async hydrateFromSaveService(story?: StoryState | null): Promise<AFIMemoryStoreData> {
    const localSnapshot = this.readLocalCache();
    try {
      const save = await SaveService.loadGame();
      if (save) {
        this.memoryStore = sanitizeAFIMemoryStore(
          save.afiMemory || localSnapshot,
          save.npcMemory,
          story || save.story
        );
        return this.memoryStore;
      }
    } catch {
      // IndexedDB unavailable in non-browser environment
    }
    if (localSnapshot) {
      this.memoryStore = sanitizeAFIMemoryStore(localSnapshot, null, story);
    }
    return this.memoryStore;
  }

  async persistStore(
    store: AFIMemoryStoreData,
    persistToSaveSlot = false
  ): Promise<void> {
    this.memoryStore = store;
    this.memoryStore.updatedAt = Date.now();
    this.writeLocalCache(this.memoryStore);

    if (!persistToSaveSlot) return;
    try {
      const existing = await SaveService.loadGame();
      if (existing) {
        await SaveService.saveGame({
          ...existing,
          afiMemory: this.memoryStore,
          npcMemory: syncAFIMemoryToLegacyMap(this.memoryStore, existing.npcMemory),
        });
      }
    } catch {
      // Safe fallback if running without IndexedDB
    }
  }

  async loadNpcDialogueHistory(npcId: string): Promise<DialogueMessage[]> {
    try {
      return await SaveService.loadDialogueHistory(npcId);
    } catch {
      return [];
    }
  }

  async saveNpcDialogueHistory(npcId: string, messages: DialogueMessage[]): Promise<void> {
    try {
      await SaveService.saveDialogueHistory(npcId, messages);
    } catch {
      // Safe fallback in headless tests
    }
  }

  clearInMemory(): void {
    this.memoryStore = createEmptyAFIMemoryStore();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(AFI_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }

  private readLocalCache(): AFIMemoryStoreData | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(AFI_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AFIMemoryStoreData;
    } catch {
      return null;
    }
  }

  private writeLocalCache(store: AFIMemoryStoreData): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(AFI_STORAGE_KEY, JSON.stringify(store));
      }
    } catch {
      // ignore quota or headless errors
    }
  }
}
