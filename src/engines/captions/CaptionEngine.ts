import { TICKS_PER_SECOND, type Tick } from '../../types/time';
import type { CaptionSegment, CaptionWord } from '../../types/timeline';
import { createId } from '../../utils/id';

export interface SpeechEngineCapabilities {
  readonly webSpeechSupported: boolean;
  readonly offlineWhisperAvailable: boolean;
  readonly statusMessage: string;
}

export function detectSpeechCapabilities(): SpeechEngineCapabilities {
  const hasWebSpeech =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  return {
    webSpeechSupported: hasWebSpeech,
    offlineWhisperAvailable: false,
    statusMessage: hasWebSpeech
      ? 'Reconocimiento Web Speech disponible para captura en vivo desde micrófono. La transcripción automática de archivos de vídeo/audio offline requiere integrar Whisper local (whisper.cpp / ONNX).'
      : 'No hay motor automático de transcripción offline (Whisper) instalado en este entorno. Puedes importar archivos .SRT/.VTT o crear y sincronizar frases manualmente.',
  };
}

/**
 * Splits a caption phrase into evenly timed individual word objects for karaoke highlighting.
 */
export function buildWordsFromText(
  text: string,
  startTicks: Tick,
  endTicks: Tick
): CaptionWord[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const total = Math.max(1, endTicks - startTicks);
  const perWord = total / tokens.length;
  return tokens.map((word, idx) => ({
    id: createId('wd'),
    text: word,
    startTicks: Math.round(startTicks + idx * perWord),
    endTicks: Math.round(startTicks + (idx + 1) * perWord),
  }));
}

function parseSrtTimestamp(raw: string): Tick {
  const m = raw.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
  if (!m) return 0;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const s = Number(m[3]);
  const ms = Number(m[4].padEnd(3, '0').slice(0, 3));
  return Math.round((h * 3600 + min * 60 + s + ms / 1000) * TICKS_PER_SECOND);
}

function formatSrtTimestamp(ticks: Tick): string {
  const totalMs = Math.max(0, Math.round((ticks / TICKS_PER_SECOND) * 1000));
  const h = Math.floor(totalMs / 3600000);
  const min = Math.floor((totalMs % 3600000) / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function parseSrtOrVtt(content: string): CaptionSegment[] {
  const cleaned = content.replace(/^WEBVTT[^\n]*\n+/i, '').replace(/\r/g, '');
  const blocks = cleaned.split(/\n\n+/);
  const segments: CaptionSegment[] = [];

  for (const block of blocks) {
    const lines = block.trim().split('\n').filter(Boolean);
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx < 0) continue;
    const [rawStart, rawEnd] = lines[timeIdx].split('-->');
    const startTicks = parseSrtTimestamp(rawStart);
    const endTicks = Math.max(startTicks + Math.round(TICKS_PER_SECOND * 0.2), parseSrtTimestamp(rawEnd));
    const text = lines.slice(timeIdx + 1).join(' ').trim();
    if (!text) continue;
    segments.push({
      id: createId('seg'),
      startTicks,
      endTicks,
      text,
      words: buildWordsFromText(text, startTicks, endTicks),
    });
  }
  return segments;
}

export function exportSegmentsToSrt(segments: ReadonlyArray<CaptionSegment>): string {
  return segments
    .map(
      (seg, idx) =>
        `${idx + 1}\n${formatSrtTimestamp(seg.startTicks)} --> ${formatSrtTimestamp(seg.endTicks)}\n${seg.text}`
    )
    .join('\n\n');
}
