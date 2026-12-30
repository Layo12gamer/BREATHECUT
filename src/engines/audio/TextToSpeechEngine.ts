import { createId } from '../../core/utils/id';
import { secondsToTicks } from '../../core/timeline/timebase';
import type { CaptionSegment, CaptionWord } from '../../types/timeline';

export type TtsEngineKind = 'offline-formant' | 'browser-speech';

export type TtsVoiceProfileId =
  | 'neutral-es'
  | 'narrator-warm'
  | 'energetic-reel'
  | 'soft-story'
  | 'robot-synth';

export interface TtsPreset {
  readonly id: string;
  readonly name: string;
  readonly language: string;
  readonly profileId: TtsVoiceProfileId;
  readonly rate: number;
  readonly pitch: number;
  readonly volume: number;
  readonly pauseMs: number;
}

export interface BrowserVoiceOption {
  readonly voiceURI: string;
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
}

export interface TtsSynthesisResult {
  readonly file: File;
  readonly previewUrl: string;
  readonly durationSec: number;
  readonly segments: ReadonlyArray<CaptionSegment>;
  readonly notice: string;
}

const PRESETS_STORAGE_KEY = 'breathecut:tts_presets:v1';

export const SUPPORTED_TTS_LANGUAGES: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'Inglés' },
  { code: 'fr', label: 'Francés' },
  { code: 'pt', label: 'Portugués' },
  { code: 'it', label: 'Italiano' },
  { code: 'de', label: 'Alemán' },
  { code: 'ja', label: 'Japonés' },
  { code: 'ko', label: 'Coreano' },
];

export const BUILTIN_TTS_PRESETS: ReadonlyArray<TtsPreset> = [
  {
    id: 'tts-reel',
    name: 'Reel Viral Dinámico',
    language: 'es',
    profileId: 'energetic-reel',
    rate: 1.12,
    pitch: 1.06,
    volume: 1,
    pauseMs: 140,
  },
  {
    id: 'tts-doc',
    name: 'Narrador Profundo',
    language: 'es',
    profileId: 'narrator-warm',
    rate: 0.94,
    pitch: 0.84,
    volume: 1,
    pauseMs: 260,
  },
  {
    id: 'tts-minimal',
    name: 'Susurro Estético',
    language: 'es',
    profileId: 'soft-story',
    rate: 0.92,
    pitch: 1.14,
    volume: 0.95,
    pauseMs: 220,
  },
  {
    id: 'tts-cyber',
    name: 'HUD / Sintético',
    language: 'es',
    profileId: 'robot-synth',
    rate: 1.05,
    pitch: 0.95,
    volume: 1,
    pauseMs: 160,
  },
];

export function loadSavedTtsPresets(): TtsPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [...BUILTIN_TTS_PRESETS];
    const parsed = JSON.parse(raw) as TtsPreset[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...BUILTIN_TTS_PRESETS];
  } catch {
    return [...BUILTIN_TTS_PRESETS];
  }
}

export function saveTtsPreset(preset: TtsPreset): TtsPreset[] {
  const existing = loadSavedTtsPresets().filter((p) => p.id !== preset.id);
  const next = [preset, ...existing];
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function getBrowserVoices(languagePrefix?: string): BrowserVoiceOption[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const all = window.speechSynthesis.getVoices().map((v) => ({
    voiceURI: v.voiceURI,
    name: v.name,
    lang: v.lang,
    localService: v.localService,
  }));
  if (!languagePrefix) return all;
  return all.filter((v) => v.lang.toLowerCase().startsWith(languagePrefix.toLowerCase()));
}

export function speakBrowserPreview(params: {
  text: string;
  language: string;
  voiceURI?: string;
  rate: number;
  pitch: number;
  volume: number;
  onEnd?: () => void;
}): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(params.text);
  utter.lang = params.language;
  utter.rate = Math.max(0.5, Math.min(2, params.rate));
  utter.pitch = Math.max(0.3, Math.min(2, params.pitch));
  utter.volume = Math.max(0, Math.min(1, params.volume));
  if (params.voiceURI) {
    const match = window.speechSynthesis.getVoices().find((v) => v.voiceURI === params.voiceURI);
    if (match) utter.voice = match;
  }
  if (params.onEnd) {
    utter.onend = params.onEnd;
    utter.onerror = params.onEnd;
  }
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopBrowserSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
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
  writeStr(32, ''); // unused
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    off += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

const VOWEL_FORMANTS: Record<string, [number, number, number]> = {
  a: [730, 1090, 2440],
  e: [530, 1840, 2480],
  i: [270, 2290, 3010],
  o: [570, 840, 2410],
  u: [300, 870, 2240],
};

/**
 * Built-in local Offline Formant-Prosody Synthesizer.
 * Generates a real playable & exportable 16-bit WAV File plus exact word-aligned
 * CaptionSegment timestamps without requiring external cloud APIs.
 */
export async function synthesizeOfflineSpeechWav(params: {
  text: string;
  profileId: TtsVoiceProfileId;
  rate: number;
  pitch: number;
  volume: number;
  pauseMs: number;
}): Promise<TtsSynthesisResult> {
  const cleanText = params.text.trim() || 'Hola BreatheCut';
  const rate = Math.max(0.5, Math.min(2, params.rate));
  const volume = Math.max(0.1, Math.min(1.5, params.volume));
  const pauseSec = Math.max(0.05, Math.min(0.8, params.pauseMs / 1000));

  const profilePitchMap: Record<TtsVoiceProfileId, number> = {
    'neutral-es': 145,
    'narrator-warm': 108,
    'energetic-reel': 176,
    'soft-story': 205,
    'robot-synth': 130,
  };
  const baseF0 = profilePitchMap[params.profileId] * Math.max(0.5, Math.min(1.8, params.pitch));
  const sr = 24000;

  // Split text into phrase segments by punctuation / ~6 words
  const tokens = cleanText.split(/\s+/).filter(Boolean);
  const wordTimings: Array<{ text: string; startSec: number; endSec: number; pauseAfterSec: number }> = [];
  let cursor = 0.08;
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    const syllableApprox = Math.max(1, (w.match(/[aeiouáéíóúü]/gi) ?? []).length || Math.ceil(w.length / 3));
    const dur = Math.max(0.14, (syllableApprox * 0.145) / rate);
    const hasPunct = /[.,!?;:]$/.test(w);
    const gap = (hasPunct ? pauseSec : 0.045) / Math.sqrt(rate);
    wordTimings.push({ text: w, startSec: cursor, endSec: cursor + dur, pauseAfterSec: gap });
    cursor += dur + gap;
  }

  const totalSec = Math.max(0.6, cursor + 0.15);
  const totalSamples = Math.ceil(totalSec * sr);
  const out = new Float32Array(totalSamples);

  const isRobot = params.profileId === 'robot-synth';
  let phase = 0;

  for (let wIdx = 0; wIdx < wordTimings.length; wIdx++) {
    const wt = wordTimings[wIdx];
    const cleanWord = wt.text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const vowels = cleanWord.match(/[aeiou]/g) ?? ['a'];
    const sStart = Math.floor(wt.startSec * sr);
    const sEnd = Math.min(totalSamples, Math.floor(wt.endSec * sr));
    const wLen = Math.max(1, sEnd - sStart);

    // Prosody pitch arc across utterance
    const phrasePos = wIdx / Math.max(1, wordTimings.length - 1);
    const intonation = isRobot ? 1 : 1.06 - phrasePos * 0.12 + (wt.text.endsWith('?') ? 0.18 : 0);

    for (let i = sStart; i < sEnd; i++) {
      const u = (i - sStart) / wLen;
      const vowelChar = vowels[Math.min(vowels.length - 1, Math.floor(u * vowels.length))];
      const [f1, f2, f3] = VOWEL_FORMANTS[vowelChar] ?? VOWEL_FORMANTS.a;

      const env =
        u < 0.08
          ? u / 0.08
          : u > 0.86
            ? Math.max(0, (1 - u) / 0.14)
            : 0.9 + 0.1 * Math.sin(u * Math.PI * 2);

      const f0 = baseF0 * intonation * (isRobot ? 1 : 1 + 0.025 * Math.sin(u * Math.PI * 3));
      phase += (2 * Math.PI * f0) / sr;

      // Glottal-like harmonic pulse + 3 formant resonances + light consonant aspiration
      const glottal =
        0.5 * Math.sin(phase) +
        0.3 * Math.sin(phase * 2) +
        0.18 * Math.sin(phase * 3) +
        (isRobot ? 0.25 * Math.sign(Math.sin(phase)) : 0);
      const t = i / sr;
      const formantMix =
        0.52 * Math.sin(2 * Math.PI * f1 * t) * Math.abs(glottal) +
        0.32 * Math.sin(2 * Math.PI * f2 * t) * (0.5 + 0.5 * Math.sin(phase)) +
        0.16 * Math.sin(2 * Math.PI * f3 * t);
      const consonantBreath =
        /[sfzjcx]/.test(cleanWord[Math.min(cleanWord.length - 1, Math.floor(u * cleanWord.length))] ?? '')
          ? (((Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.16)
          : 0;

      out[i] = Math.max(-0.95, Math.min(0.95, (formantMix * 0.65 + glottal * 0.25 + consonantBreath) * env * volume * 0.62));
    }
  }

  // Group words into CaptionSegments (up to 5 words or punctuation break)
  const segments: CaptionSegment[] = [];
  let segWords: CaptionWord[] = [];
  for (let i = 0; i < wordTimings.length; i++) {
    const wt = wordTimings[i];
    segWords.push({
      id: createId('wd'),
      text: wt.text,
      startTicks: secondsToTicks(wt.startSec),
      endTicks: secondsToTicks(wt.endSec),
    });
    const isBreak = /[.,!?;:]$/.test(wt.text) || segWords.length >= 5 || i === wordTimings.length - 1;
    if (isBreak && segWords.length > 0) {
      segments.push({
        id: createId('seg'),
        startTicks: segWords[0].startTicks,
        endTicks: segWords[segWords.length - 1].endTicks,
        text: segWords.map((w) => w.text).join(' '),
        words: segWords,
      });
      segWords = [];
    }
  }

  const blob = encodeMonoWav(out, sr);
  const file = new File([blob], `voz_tts_${Date.now()}.wav`, { type: 'audio/wav' });
  const previewUrl = URL.createObjectURL(blob);

  return {
    file,
    previewUrl,
    durationSec: totalSec,
    segments,
    notice:
      'Audio WAV sintetizado localmente con sincronización exacta de subtítulos. Para voces neuronales naturales del sistema, usa el motor "Voz del navegador" para previsualizar.',
  };
}
