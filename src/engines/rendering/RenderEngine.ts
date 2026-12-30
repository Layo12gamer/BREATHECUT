import type { IRenderEngine, RenderCapabilities } from '../../types/engines';
import { getPlatformBridge } from '../../services/platform';

/**
 * Render/Export pipeline interface.
 * Honestly reports that FFmpeg encoding/export is not yet implemented in BreatheCut 0.1.
 */
export class RenderEngine implements IRenderEngine {
  async getCapabilities(): Promise<RenderCapabilities> {
    const bridge = getPlatformBridge();
    const status = await bridge.render.getBackendStatus();
    if (status.available) {
      return {
        available: true,
        exportImplemented: false,
        backendName: status.version ?? 'FFmpeg',
        reason: 'FFmpeg detected on system, but timeline export encoding is scheduled for a future milestone.',
      };
    }
    return {
      available: false,
      exportImplemented: false,
      backendName: 'FFmpeg (planned)',
      reason: status.licensingNote,
    };
  }
}
