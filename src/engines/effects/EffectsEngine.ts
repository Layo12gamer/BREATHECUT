import type { EffectDefinition, IEffectsEngine } from '../../types/engines';

/**
 * Effects registry foundation.
 * No effects are active in BreatheCut 0.1 — definitions remain clearly marked unimplemented.
 */
export class EffectsEngine implements IEffectsEngine {
  private readonly registry: ReadonlyArray<EffectDefinition> = [];

  listEffects(): ReadonlyArray<EffectDefinition> {
    return this.registry;
  }

  isEffectAvailable(effectId: string): boolean {
    return this.registry.some((effect) => effect.id === effectId && effect.implemented);
  }
}
