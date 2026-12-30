export type SfxKind = 'whoosh' | 'pop' | 'bass-drop' | 'riser' | 'click' | 'glitch-zap';

export interface SfxPresetMeta {
  readonly kind: SfxKind;
  readonly name: string;
  readonly category: string;
  readonly durationSec: number;
  readonly description: string;
}

export const BUILTIN_SFX_PACK: ReadonlyArray<SfxPresetMeta> = [
  {
    kind: 'whoosh',
    name: 'Whoosh Transición',
    category: 'Transiciones',
    durationSec: 0.55,
    description: 'Barrido aéreo filtrado para entradas y cortes.',
  },
  {
    kind: 'pop',
    name: 'Pop Burbuja',
    category: 'Interfaz',
    durationSec: 0.22,
    description: 'Impacto corto para aparición de textos y stickers.',
  },
  {
    kind: 'bass-drop',
    name: 'Sub Bass Drop',
    category: 'Impactos',
    durationSec: 1.15,
    description: 'Caída de subgrave cinematográfica para beats.',
  },
  {
    kind: 'riser',
    name: 'Riser Tensión',
    category: 'Transiciones',
    durationSec: 1.4,
    description: 'Ascenso progresivo de frecuencia hacia un drop.',
  },
  {
    kind: 'click',
    name: 'Click UI Preciso',
    category: 'Interfaz',
    durationSec: 0.12,
    description: 'Clic táctil para contadores, HUD y botones.',
  },
  {
    kind: 'glitch-zap',
    name: 'Zap Digital Glitch',
    category: 'Glitch',
    durationSec: 0.35,
    description: 'Descarga digital para cortes VHS o glitch.',
  },
];

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let off = 44;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    off += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export function synthesizeSfxWavFile(kind: SfxKind): { file: File; previewUrl: string; durationSec: number } {
  const meta = BUILTIN_SFX_PACK.find((s) => s.kind === kind) ?? BUILTIN_SFX_PACK[0];
  const sr = 44100;
  const len = Math.round(meta.durationSec * sr);
  const out = new Float32Array(len);

  let lp = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    const t = i / sr;
    const noise = (((Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1) * 2) - 1;

    if (kind === 'whoosh') {
      const env = Math.sin(u * Math.PI) ** 1.4;
      const cutoff = 180 + Math.sin(u * Math.PI) * 3200;
      const a = (1 / sr) / (1 / (2 * Math.PI * cutoff) + 1 / sr);
      lp += a * (noise - lp);
      out[i] = lp * env * 0.9;
    } else if (kind === 'pop') {
      const env = Math.exp(-u * 14);
      const freq = 240 + 460 * Math.exp(-u * 18);
      out[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.85;
    } else if (kind === 'bass-drop') {
      const env = Math.exp(-u * 3.1) * Math.min(1, u * 45);
      const freq = 140 * Math.exp(-u * 2.2) + 34;
      out[i] = Math.tanh(Math.sin(2 * Math.PI * freq * t) * 1.6) * env * 0.88;
    } else if (kind === 'riser') {
      const env = u ** 1.6 * Math.min(1, (1 - u) * 20);
      const freq = 90 + u * u * 1100;
      out[i] = (0.65 * Math.sin(2 * Math.PI * freq * t) + 0.35 * noise * u) * env * 0.72;
    } else if (kind === 'click') {
      const env = Math.exp(-u * 32);
      out[i] = (Math.sin(2 * Math.PI * 1650 * t) * 0.6 + noise * 0.4) * env * 0.8;
    } else {
      const env = Math.min(1, u * 40) * (1 - u);
      const stepFreq = 180 + Math.floor(u * 14) * 95;
      out[i] = (Math.sign(Math.sin(2 * Math.PI * stepFreq * t)) * 0.45 + noise * 0.35) * env * 0.65;
    }
  }

  const blob = encodeMonoWav(out, sr);
  const file = new File([blob], `sfx_${kind}.wav`, { type: 'audio/wav' });
  const previewUrl = URL.createObjectURL(blob);
  return { file, previewUrl, durationSec: meta.durationSec };
}
