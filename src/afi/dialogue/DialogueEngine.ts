import { GeminiAdapter } from '../adapters/GeminiAdapter';
import type {
  AFIConfig,
  AFIProvider,
  AFIProviderRequest,
  AFIProviderResult,
} from '../types/AFITypes';
import { clearLocalResponseCache, generateLocalDialogueResponse } from './ResponseGenerator';

class LocalDialogueProvider implements AFIProvider {
  readonly id = 'afi-local';
  readonly isCloudProvider = false;
  private config: AFIConfig;

  constructor(config: AFIConfig) {
    this.config = config;
  }

  setConfig(config: AFIConfig): void {
    this.config = config;
  }

  isAvailable(config: AFIConfig): boolean {
    return config.enabled;
  }

  async generateReply(request: AFIProviderRequest): Promise<AFIProviderResult> {
    return generateLocalDialogueResponse(request, this.config);
  }
}

export class DialogueEngine {
  private readonly localProvider: LocalDialogueProvider;
  private readonly cloudProvider: AFIProvider;

  constructor(config: AFIConfig, cloudProvider: AFIProvider = new GeminiAdapter()) {
    this.localProvider = new LocalDialogueProvider(config);
    this.cloudProvider = cloudProvider;
  }

  syncConfig(config: AFIConfig): void {
    this.localProvider.setConfig(config);
  }

  clearCaches(): void {
    clearLocalResponseCache();
  }

  async processTurn(
    config: AFIConfig,
    request: AFIProviderRequest
  ): Promise<AFIProviderResult> {
    // 1. Local-only mode: zero cloud/Gemini requests guaranteed
    if (config.providerMode === 'local-only') {
      return this.localProvider.generateReply(request);
    }

    // 2. Optional cloud-assisted or auto-fallback mode
    if (this.cloudProvider.isAvailable(config, request.context)) {
      try {
        const cloudRes = await this.cloudProvider.generateReply(request);
        if (cloudRes.responseText && !cloudRes.error) {
          return cloudRes;
        }
        if (config.providerMode === 'cloud-assisted' && cloudRes.error) {
          // Even in cloud-assisted, provide safe local text when desired by caller or attach error transparently
          const localFallback = await this.localProvider.generateReply(request);
          return {
            ...localFallback,
            error: cloudRes.error,
          };
        }
      } catch {
        // Automatic fallback to local Phase 1 engine
      }
    }

    return this.localProvider.generateReply(request);
  }
}
