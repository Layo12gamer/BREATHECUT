export type StemKind = 'vocals' | 'instrumental' | 'bass' | 'percussion';

export interface SeparatedStemResult {
  readonly kind: StemKind;
  readonly label: string;
  readonly description: string;
  readonly file: File;
  readonly previewUrl: string;
  readonly durationSec: number;
  readonly waveformSamples: ReadonlyArray<number>;
  readonly peakLevel: number;
}

export interface AudioSeparationOutcome {
  readonly stems: ReadonlyArray<SeparatedStemResult>;
  readonly isMonoInput: boolean;
  readonly durationSec: number;
  readonly disclaimer: string;
}

function encodeWavFromMonoOrStereo(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number
): Blob {
  const numSamples = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numSamples * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function buildPreviewPeaks(data: Float32Array, bins = 64): { peaks: number[]; maxPeak: number } {
  const step = Math.max(1, Math.floor(data.length / bins));
  const peaks: number[] = [];
  let maxPeak = 0;
  for (let b = 0; b < bins; b++) {
    const start = b * step;
    const end = Math.min(data.length, start + step);
    let pk = 0;
    for (let i = start; i < end; i++) {
      const v = Math.abs(data[i]);
      if (v > pk) pk = v;
    }
    peaks.push(pk);
    if (pk > maxPeak) maxPeak = pk;
  }
  return { peaks, maxPeak };
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Separates an audio buffer into 4 real spectral/stereo stems (Vocals, Instrumental,
 * Bass, Percussion) using chunked non-blocking DSP filtering so the UI remains responsive.
 */
export async function separateAudioStems(params: {
  sourceName: string;
  url: string;
  selectedKinds: ReadonlyArray<StemKind>;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageLabel: string) => void;
}): Promise<AudioSeparationOutcome> {
  const { sourceName, url, selectedKinds, signal, onProgress } = params;
  const checkAbort = () => {
    if (signal?.aborted) {
      throw new DOMException('Separación cancelada por el usuario', 'AbortError');
    }
  };

  onProgress?.(5, 'Decodificando pistas PCM...');
  const response = await fetch(url, { signal });
  const arrayBuffer = await response.arrayBuffer();
  checkAbort();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close().catch(() => {});
  }
  checkAbort();

  const sr = decoded.sampleRate || 44100;
  const len = decoded.length;
  const inL = decoded.getChannelData(0);
  const isMonoInput = decoded.numberOfChannels < 2;
  const inR = isMonoInput ? inL : decoded.getChannelData(1);

  const wanted = new Set(selectedKinds);
  const vocL = wanted.has('vocals') ? new Float32Array(len) : null;
  const vocR = wanted.has('vocals') ? new Float32Array(len) : null;
  const instL = wanted.has('instrumental') ? new Float32Array(len) : null;
  const instR = wanted.has('instrumental') ? new Float32Array(len) : null;
  const bassArr = wanted.has('bass') ? new Float32Array(len) : null;
  const percArr = wanted.has('percussion') ? new Float32Array(len) : null;

  // Cascaded biquad-equivalent 1-pole filter coefficients
  const dt = 1 / sr;
  const aBass = dt / (1 / (2 * Math.PI * 190) + dt);
  const aVocLow = dt / (1 / (2 * Math.PI * 290) + dt);
  const aVocHigh = dt / (1 / (2 * Math.PI * 4200) + dt);
  const aPercHigh = dt / (1 / (2 * Math.PI * 2400) + dt);

  let lpBass1 = 0;
  let lpBass2 = 0;
  let lpVocLow = 0;
  let lpVocHigh = 0;
  let lpPerc = 0;
  let envFast = 0;
  let envSlow = 0;

  const chunkSize = 65536;
  for (let start = 0; start < len; start += chunkSize) {
    checkAbort();
    const end = Math.min(len, start + chunkSize);

    for (let i = start; i < end; i++) {
      const l = inL[i];
      const r = inR[i];
      const mid = 0.5 * (l + r);
      const side = 0.5 * (l - r);

      // Bass stem (<190Hz cascaded LP)
      lpBass1 += aBass * (mid - lpBass1);
      lpBass2 += aBass * (lpBass1 - lpBass2);
      if (bassArr) {
        bassArr[i] = lpBass2 * 1.15;
      }

      // Vocal bandpass (290Hz..4200Hz center-weighted)
      lpVocLow += aVocLow * (mid - lpVocLow);
      const midAbove290 = mid - lpVocLow;
      lpVocHigh += aVocHigh * (midAbove290 - lpVocHigh);
      const sideSuppression = isMonoInput ? 1 : Math.max(0.15, 1 - Math.abs(side) * 2.4);
      const vocalSample = lpVocHigh * sideSuppression * 1.15;

      if (vocL && vocR) {
        vocL[i] = vocalSample;
        vocR[i] = vocalSample;
      }

      // Instrumental: preserve stereo side + subtract isolated center vocal band
      if (instL && instR) {
        instL[i] = Math.max(-1, Math.min(1, l - vocalSample * 0.78));
        instR[i] = Math.max(-1, Math.min(1, r - vocalSample * 0.78));
      }

      // Percussion: high-frequency content + transient attack detector
      lpPerc += aPercHigh * (mid - lpPerc);
      const highBand = mid - lpPerc;
      const absHigh = Math.abs(highBand);
      envFast = envFast * 0.85 + absHigh * 0.15;
      envSlow = envSlow * 0.992 + absHigh * 0.008;
      const transientGate = Math.min(1.4, Math.max(0.25, envFast / (envSlow + 0.015) * 0.55));
      if (percArr) {
        percArr[i] = Math.max(-1, Math.min(1, (highBand + lpBass2 * 0.35) * transientGate));
      }
    }

    const pct = 15 + Math.round((end / len) * 65);
    onProgress?.(pct, 'Separando bandas espectrales y campo estéreo...');
    await yieldFrame();
  }

  checkAbort();
  onProgress?.(85, 'Codificando archivos WAV reales...');

  const baseName = sourceName.replace(/\.[^/.]+$/, '');
  const stems: SeparatedStemResult[] = [];
  const metaMap: Record<StemKind, { label: string; desc: string }> = {
    vocals: { label: 'Voz principal', desc: 'Banda central 290Hz–4.2kHz con atenuación lateral.' },
    instrumental: { label: 'Instrumental / Música', desc: 'Campo estéreo lateral y base musical sin voz central.' },
    bass: { label: 'Graves / Bajo', desc: 'Subfrecuencias y línea de bajo bajo 190Hz.' },
    percussion: { label: 'Percusión / Transitorios', desc: 'Ataques rítmicos y agudos de batería.' },
  };

  const pushStem = (kind: StemKind, lData: Float32Array, rData: Float32Array) => {
    const blob = encodeWavFromMonoOrStereo(lData, rData, sr);
    const file = new File([blob], `${baseName}_${kind}.wav`, { type: 'audio/wav' });
    const previewUrl = URL.createObjectURL(blob);
    const { peaks, maxPeak } = buildPreviewPeaks(lData);
    stems.push({
      kind,
      label: metaMap[kind].label,
      description: metaMap[kind].desc,
      file,
      previewUrl,
      durationSec: decoded.duration,
      waveformSamples: peaks,
      peakLevel: maxPeak,
    });
  };

  if (vocL && vocR) pushStem('vocals', vocL, vocR);
  if (instL && instR) pushStem('instrumental', instL, instR);
  if (bassArr) pushStem('bass', bassArr, bassArr);
  if (percArr) pushStem('percussion', percArr, percArr);

  onProgress?.(100, 'Pistas listas');

  return {
    stems,
    isMonoInput,
    durationSec: decoded.duration,
    disclaimer: isMonoInput
      ? 'La fuente es mono: la separación se realizó mediante filtrado espectral de bandas; mezclas muy densas pueden conservar armónicos compartidos.'
      : 'Separación DSP local mediante matriz estéreo Mid/Side y filtrado espectral multibanda. Mezclas densas o con mucha reverberación central pueden conservar trazas entre pistas.',
  };
}
