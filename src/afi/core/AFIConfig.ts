import type { AFIContextSnapshot, AFIConfig, AFIProviderMode } from '../types/AFITypes';

export const DEFAULT_AFI_CONFIG: AFIConfig = {
  enabled: true,
  providerMode: 'local-only',
  defaultLanguage: 'auto',
  maxHistoryPerConversation: 28,
  maxSummariesPerNpc: 8,
  maxQuestionsPerNpc: 12,
  maxDiscoveriesPerNpc: 10,
  responseCacheSize: 120,
  enableMemoryPersistence: true,
};

const VALID_MODES = new Set<AFIProviderMode>([
  'local-only',
  'cloud-assisted',
  'auto-fallback',
]);

export function sanitizeAFIConfig(partial?: Partial<AFIConfig> | null): AFIConfig {
  if (!partial) return { ...DEFAULT_AFI_CONFIG };
  const mode =
    partial.providerMode && VALID_MODES.has(partial.providerMode)
      ? partial.providerMode
      : DEFAULT_AFI_CONFIG.providerMode;

  return {
    enabled:
      typeof partial.enabled === 'boolean'
        ? partial.enabled
        : DEFAULT_AFI_CONFIG.enabled,
    providerMode: mode,
    defaultLanguage: partial.defaultLanguage ?? DEFAULT_AFI_CONFIG.defaultLanguage,
    maxHistoryPerConversation:
      typeof partial.maxHistoryPerConversation === 'number' &&
      partial.maxHistoryPerConversation >= 4
        ? Math.min(100, Math.round(partial.maxHistoryPerConversation))
        : DEFAULT_AFI_CONFIG.maxHistoryPerConversation,
    maxSummariesPerNpc:
      typeof partial.maxSummariesPerNpc === 'number' && partial.maxSummariesPerNpc >= 2
        ? Math.min(20, Math.round(partial.maxSummariesPerNpc))
        : DEFAULT_AFI_CONFIG.maxSummariesPerNpc,
    maxQuestionsPerNpc:
      typeof partial.maxQuestionsPerNpc === 'number' && partial.maxQuestionsPerNpc >= 2
        ? Math.min(30, Math.round(partial.maxQuestionsPerNpc))
        : DEFAULT_AFI_CONFIG.maxQuestionsPerNpc,
    maxDiscoveriesPerNpc:
      typeof partial.maxDiscoveriesPerNpc === 'number' &&
      partial.maxDiscoveriesPerNpc >= 2
        ? Math.min(24, Math.round(partial.maxDiscoveriesPerNpc))
        : DEFAULT_AFI_CONFIG.maxDiscoveriesPerNpc,
    responseCacheSize:
      typeof partial.responseCacheSize === 'number' && partial.responseCacheSize >= 0
        ? Math.min(300, Math.round(partial.responseCacheSize))
        : DEFAULT_AFI_CONFIG.responseCacheSize,
    enableMemoryPersistence:
      typeof partial.enableMemoryPersistence === 'boolean'
        ? partial.enableMemoryPersistence
        : DEFAULT_AFI_CONFIG.enableMemoryPersistence,
  };
}

/**
 * Enforces Gemini independence: in 'local-only' mode, cloud providers are strictly forbidden.
 */
export function canUseCloudAdapter(
  config: AFIConfig,
  context: Pick<AFIContextSnapshot, 'isOnline' | 'aiConfigured'>
): boolean {
  if (!config.enabled) return false;
  if (config.providerMode === 'local-only') return false;
  return Boolean(context.isOnline && context.aiConfigured);
}
