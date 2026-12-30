import type { IAudioEngine } from '../../types/engines';
import type { ClipAudioSettings, VoiceChangerPreset } from '../../types/timeline';

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 12000] as const;
export const EQ_LABELS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '12 kHz'] as const;

export const EQ_PRESETS: ReadonlyArray<{ id: string; label: string; bands: readonly number[] }> = [
  { id: 'flat', label: 'Plano', bands: [0, 0, 0, 0, 0] },
  { id: 'voice', label: 'Voz clara', bands: [-3, 1, 3, 4, 2] },
  { id: 'podcast', label: 'Podcast', bands: [2, -1, 2, 4, 1] },
  { id: 'bass', label: 'Graves potentes', bands: [6, 4, 0, -1, 0] },
  { id: 'cinema', label: 'Cinematográfico', bands: [4, 2, -1, 2, 3] },
  { id: 'music', label: 'Música brillante', bands: [3, 1, -1, 2, 4] },
];

export const VOICE_CHANGER_PRESETS: ReadonlyArray<{
  id: VoiceChangerPreset;
  label: string;
  pitchSemitones: number;
  lowCutHz: number;
  highCutHz: number;
  reverbMix: number;
  distortion: number;
}> = [
  { id: 'none', label: 'Natural (Desactivado)', pitchSemitones: 0, lowCutHz: 20, highCutHz: 20000, reverbMix: 0, distortion: 0 },
  { id: 'deep', label: 'Voz grave', pitchSemitones: -4, lowCutHz: 40, highCutHz: 14000, reverbMix: 0.08, distortion: 0 },
  { id: 'high', label: 'Voz aguda', pitchSemitones: 4, lowCutHz: 180, highCutHz: 18000, reverbMix: 0.05, distortion: 0 },
  { id: 'robot', label: 'Robótico', pitchSemitones: -1, lowCutHz: 240, highCutHz: 4200, reverbMix: 0.12, distortion: 38 },
  { id: 'radio', label: 'Radio antigua', pitchSemitones: 0, lowCutHz: 480, highCutHz: 3200, reverbMix: 0.04, distortion: 24 },
  { id: 'telephone', label: 'Teléfono', pitchSemitones: 0, lowCutHz: 600, highCutHz: 3000, reverbMix: 0, distortion: 12 },
  { id: 'cave', label: 'Cueva / Eco', pitchSemitones: -1, lowCutHz: 80, highCutHz: 12000, reverbMix: 0.65, distortion: 0 },
];

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(0, amount) * 3.5;
  const samples = 256;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = k === 0 ? x : ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function createImpulseResponse(ctx: AudioContext, durationSec = 1.6, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(rate * durationSec));
  const impulse = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return impulse;
}

interface ElementDspChain {
  source: MediaElementAudioSourceNode;
  highpass: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  eqNodes: BiquadFilterNode[];
  shaper: WaveShaperNode;
  compressor: DynamicsCompressorNode;
  limiter: DynamicsCompressorNode;
  dryGain: GainNode;
  reverbConvolver: ConvolverNode;
  reverbGain: GainNode;
  delayNode: DelayNode;
  delayFeedback: GainNode;
  delayGain: GainNode;
  panner: StereoPannerNode;
  channelGain: GainNode;
}

/**
 * Real Web Audio API mixer & DSP graph attached cleanly to active HTMLMediaElements.
 */
export class AudioEngine implements IAudioEngine {
  private volume = 1;
  private muted = false;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private chains = new WeakMap<HTMLMediaElement, ElementDspChain>();
  private impulseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.impulseBuffer = createImpulseResponse(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOrCreateChain(el: HTMLMediaElement): ElementDspChain | null {
    const existing = this.chains.get(el);
    if (existing) return existing;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;

    try {
      const source = ctx.createMediaElementSource(el);
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 20;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 20000;

      const eqNodes = EQ_FREQUENCIES.map((freq, idx) => {
        const node = ctx.createBiquadFilter();
        node.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        node.frequency.value = freq;
        node.Q.value = 1.1;
        node.gain.value = 0;
        return node;
      });

      const shaper = ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(0);
      shaper.oversample = '2x';

      const compressor = ctx.createDynamicsCompressor();
      const limiter = ctx.createDynamicsCompressor();
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.08;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 1;

      const reverbConvolver = ctx.createConvolver();
      if (this.impulseBuffer) reverbConvolver.buffer = this.impulseBuffer;
      const reverbGain = ctx.createGain();
      reverbGain.gain.value = 0;

      const delayNode = ctx.createDelay(1.5);
      delayNode.delayTime.value = 0.2;
      const delayFeedback = ctx.createGain();
      delayFeedback.gain.value = 0;
      const delayGain = ctx.createGain();
      delayGain.gain.value = 0;

      const panner = ctx.createStereoPanner();
      const channelGain = ctx.createGain();

      // Wire series chain
      source.connect(highpass);
      highpass.connect(lowpass);
      let prev: AudioNode = lowpass;
      for (const eq of eqNodes) {
        prev.connect(eq);
        prev = eq;
      }
      prev.connect(shaper);
      shaper.connect(compressor);
      compressor.connect(limiter);

      // Parallel dry / reverb / delay-echo
      limiter.connect(dryGain);
      dryGain.connect(panner);

      limiter.connect(reverbConvolver);
      reverbConvolver.connect(reverbGain);
      reverbGain.connect(panner);

      limiter.connect(delayNode);
      delayNode.connect(delayFeedback);
      delayFeedback.connect(delayNode);
      delayNode.connect(delayGain);
      delayGain.connect(panner);

      panner.connect(channelGain);
      channelGain.connect(this.masterGain);

      const chain: ElementDspChain = {
        source,
        highpass,
        lowpass,
        eqNodes,
        shaper,
        compressor,
        limiter,
        dryGain,
        reverbConvolver,
        reverbGain,
        delayNode,
        delayFeedback,
        delayGain,
        panner,
        channelGain,
      };
      this.chains.set(el, chain);
      return chain;
    } catch {
      // Element may already be connected or blocked by browser CORS policy; gracefully skip DSP graph.
      return null;
    }
  }

  /**
   * Applies real-time Web Audio DSP parameters to the active media element.
   */
  applyElementSettings(
    el: HTMLMediaElement,
    settings: ClipAudioSettings,
    linearGain: number,
    isMuted: boolean
  ): void {
    const voice = VOICE_CHANGER_PRESETS.find((v) => v.id === (settings.voiceChangerPreset ?? 'none'));
    const hasDsp =
      Boolean(settings.eqEnabled) ||
      (settings.reverbMix ?? 0) > 0.01 ||
      (settings.delayMs ?? 0) > 5 ||
      (settings.echoMix ?? 0) > 0.01 ||
      (settings.distortionAmount ?? 0) > 1 ||
      (settings.noiseReduction ?? 0) > 0.02 ||
      (settings.lowCutHz ?? 20) > 25 ||
      (settings.highCutHz ?? 20000) < 19500 ||
      Math.abs(settings.pan ?? 0) > 0.02 ||
      Math.abs(settings.balance ?? 0) > 0.02 ||
      (settings.compressionRatio ?? 1) > 1.2 ||
      (settings.limiterDb ?? 0) < -0.5 ||
      (settings.voiceChangerPreset && settings.voiceChangerPreset !== 'none');

    // Pitch shifting via HTMLMediaElement playbackRate + preservesPitch=false when user shifts pitch
    const pitchSemi = (settings.pitchSemitones ?? 0) + (voice?.pitchSemitones ?? 0);
    const pitchFactor = Math.max(0.5, Math.min(2, Math.pow(2, pitchSemi / 12)));
    try {
      const targetEl = el as HTMLMediaElement & { preservesPitch?: boolean };
      if ('preservesPitch' in targetEl) {
        targetEl.preservesPitch = Math.abs(pitchSemi) < 0.05 ? Boolean(settings.preservePitch ?? true) : false;
      }
      if (Math.abs(el.playbackRate - pitchFactor) > 0.01) {
        el.playbackRate = pitchFactor;
      }
    } catch {
      // Ignore unsupported browsers
    }

    if (!hasDsp && !this.chains.has(el)) {
      el.muted = isMuted;
      el.volume = Math.max(0, Math.min(1, linearGain));
      return;
    }

    const chain = this.getOrCreateChain(el);
    if (!chain || !this.ctx) {
      el.muted = isMuted;
      el.volume = Math.max(0, Math.min(1, linearGain));
      return;
    }

    // Keep element unmuted at 1.0 when routed through Web Audio GainNode
    el.muted = false;
    el.volume = 1;

    const now = this.ctx.currentTime;
    const nr = Math.max(0, Math.min(1, settings.noiseReduction ?? 0));
    // Real noise reduction spectral shaping (highpass rumble removal + lowpass hiss suppression)
    const hpFreq = Math.max(settings.lowCutHz ?? 20, voice?.lowCutHz ?? 20, 20 + nr * 180);
    const lpFreq = Math.min(settings.highCutHz ?? 20000, voice?.highCutHz ?? 20000, 20000 - nr * 9500);
    chain.highpass.frequency.setTargetAtTime(Math.max(20, hpFreq), now, 0.02);
    chain.lowpass.frequency.setTargetAtTime(Math.max(400, lpFreq), now, 0.02);

    const bands = settings.eqBands ?? [0, 0, 0, 0, 0];
    chain.eqNodes.forEach((node, idx) => {
      const gain = settings.eqEnabled ? Number(bands[idx] ?? 0) : 0;
      node.gain.setTargetAtTime(Math.max(-18, Math.min(18, gain)), now, 0.02);
    });

    const distAmt = Math.max(settings.distortionAmount ?? 0, voice?.distortion ?? 0);
    chain.shaper.curve = makeDistortionCurve(distAmt);

    chain.compressor.threshold.setTargetAtTime(settings.compressionThresholdDb ?? -18, now, 0.02);
    chain.compressor.ratio.setTargetAtTime(Math.max(1, settings.compressionRatio ?? 1), now, 0.02);
    chain.limiter.threshold.setTargetAtTime(settings.limiterDb ?? 0, now, 0.02);

    const revMix = Math.max(0, Math.min(1, (settings.reverbMix ?? 0) + (voice?.reverbMix ?? 0)));
    chain.reverbGain.gain.setTargetAtTime(revMix, now, 0.02);

    const delaySec = Math.max(0.01, Math.min(1.0, (settings.delayMs ?? 0) / 1000));
    const echoWet = Math.max(0, Math.min(1, settings.echoMix ?? 0));
    chain.delayNode.delayTime.setTargetAtTime(delaySec, now, 0.02);
    chain.delayFeedback.gain.setTargetAtTime(Math.min(0.85, settings.delayFeedback ?? (echoWet > 0 ? 0.38 : 0)), now, 0.02);
    chain.delayGain.gain.setTargetAtTime(echoWet, now, 0.02);

    const combinedPan = Math.max(-1, Math.min(1, (settings.pan ?? 0) + (settings.balance ?? 0)));
    chain.panner.pan.setTargetAtTime(settings.invertChannels ? -combinedPan : combinedPan, now, 0.02);

    const normBoost = settings.normalize ? 1.25 : 1;
    const finalGain = isMuted ? 0 : Math.max(0, Math.min(2.5, linearGain * normBoost));
    chain.channelGain.gain.setTargetAtTime(finalGain, now, 0.015);
  }

  setMasterVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  setMasterMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  getState(): { readonly volume: number; readonly muted: boolean } {
    return { volume: this.volume, muted: this.muted };
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
