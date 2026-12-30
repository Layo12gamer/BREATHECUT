import { useRef, useState } from 'react';
import { Download, Hand, ListPlus, Plus, Trash2, Upload } from 'lucide-react';
import { TICKS_PER_SECOND } from '../../types/time';
import type { CaptionSegment, CaptionStyleVariant, CaptionTimelineItem } from '../../types/timeline';
import {
  buildWordsFromText,
  detectSpeechCapabilities,
  exportSegmentsToSrt,
  parseSrtOrVtt,
} from '../../engines/captions/CaptionEngine';
import { useEditorStore } from '../../stores/editorStore';
import { createId } from '../../utils/id';

export function CaptionEditorSection({ clip }: { clip: CaptionTimelineItem }) {
  const updateClip = useEditorStore((s) => s.updateClip);
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const notify = useEditorStore((s) => s.notify);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [lyricsModalOpen, setLyricsModalOpen] = useState(false);
  const [lyricsDraft, setLyricsDraft] = useState('');
  const [tapIndex, setTapIndex] = useState(0);
  const caps = detectSpeechCapabilities();

  const addPhrase = () => {
    const start = Math.max(clip.startTicks, playheadTicks);
    const end = Math.min(clip.startTicks + clip.durationTicks, start + Math.round(TICKS_PER_SECOND * 2.5));
    const text = 'Nueva frase';
    const nextSeg = {
      id: createId('seg'),
      startTicks: start,
      endTicks: Math.max(start + Math.round(TICKS_PER_SECOND * 0.5), end),
      text,
      words: buildWordsFromText(text, start, Math.max(start + Math.round(TICKS_PER_SECOND * 0.5), end)),
    };
    updateClip(clip.id, { segments: [...clip.segments, nextSeg] }, 'Añadir frase de subtítulo');
  };

  const handleApplyLyrics = () => {
    const lines = lyricsDraft
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const span = Math.max(Math.round(TICKS_PER_SECOND * 0.8), Math.floor(clip.durationTicks / lines.length));
    const segments: CaptionSegment[] = lines.map((line, idx) => {
      const start = clip.startTicks + idx * span;
      const end = idx === lines.length - 1 ? clip.startTicks + clip.durationTicks : start + span;
      return {
        id: createId('seg'),
        startTicks: start,
        endTicks: Math.max(start + 1500, end),
        text: line,
        words: buildWordsFromText(line, start, Math.max(start + 1500, end)),
      };
    });
    updateClip(clip.id, { segments }, 'Importar letra a subtítulos');
    setLyricsModalOpen(false);
    setTapIndex(0);
    notify('info', 'Letra dividida', `Se generaron ${segments.length} bloques listos para ajustar o marcar al ritmo.`);
  };

  const handleTapSync = () => {
    if (clip.segments.length === 0) return;
    const currentIdx = Math.min(clip.segments.length - 1, tapIndex);
    const nextSegments = clip.segments.map((seg, i) => {
      if (i === currentIdx) {
        const s = Math.max(clip.startTicks, playheadTicks);
        const e = Math.max(s + Math.round(TICKS_PER_SECOND * 0.6), seg.endTicks);
        return { ...seg, startTicks: s, endTicks: e, words: buildWordsFromText(seg.text, s, e) };
      }
      if (i === currentIdx - 1) {
        const e = Math.max(seg.startTicks + Math.round(TICKS_PER_SECOND * 0.3), playheadTicks);
        return { ...seg, endTicks: e, words: buildWordsFromText(seg.text, seg.startTicks, e) };
      }
      return seg;
    });
    updateClip(clip.id, { segments: nextSegments });
    setTapIndex((prev) => (prev + 1 < clip.segments.length ? prev + 1 : 0));
  };

  const handleImportSrt = async (file: File) => {
    const text = await file.text();
    const parsed = parseSrtOrVtt(text);
    if (parsed.length === 0) {
      notify('warning', 'SRT/VTT vacío', 'No se encontraron líneas de subtítulo válidas.');
      return;
    }
    const maxEnd = Math.max(...parsed.map((p) => p.endTicks));
    updateClip(
      clip.id,
      {
        segments: parsed,
        durationTicks: Math.max(clip.durationTicks, maxEnd - clip.startTicks),
      },
      'Importar subtítulos SRT/VTT'
    );
    notify('info', 'Subtítulos importados', `Se cargaron ${parsed.length} frases desde "${file.name}".`);
  };

  const handleExportSrt = () => {
    const srt = exportSegmentsToSrt(clip.segments);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${clip.name.replace(/\s+/g, '_')}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-2.5 text-[11px]">
      <div
        className="p-2 rounded border text-[10.5px] leading-snug"
        style={{ backgroundColor: 'var(--bc-warn-bg)', borderColor: 'var(--bc-warn-border)', color: 'var(--bc-warn-text)' }}
      >
        Alcance: <strong>{clip.sourceScope === 'project' ? 'Proyecto completo' : 'Solo clip vinculado'}</strong>.{' '}
        {caps.statusMessage}
      </div>

      {/* Style settings */}
      <div className="grid grid-cols-2 gap-1.5">
        <label className="space-y-0.5">
          <span className="text-[10px] text-[var(--bc-text-muted)]">Fuente</span>
          <select
            value={clip.fontFamily}
            onChange={(e) => updateClip(clip.id, { fontFamily: e.target.value })}
            className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
          >
            <option value="Manrope">Manrope</option>
            <option value="DM Sans">DM Sans</option>
            <option value="Inter">Inter</option>
            <option value="JetBrains Mono">JetBrains Mono</option>
            <option value="Arial">Arial</option>
          </select>
        </label>
        <label className="space-y-0.5">
          <span className="text-[10px] text-[var(--bc-text-muted)]">Tamaño (px)</span>
          <input
            type="number"
            min={18}
            max={140}
            value={clip.fontSizePx}
            onChange={(e) => updateClip(clip.id, { fontSizePx: Number(e.target.value) || 48 })}
            className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
          />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <label className="space-y-0.5 text-[10px] text-[var(--bc-text-muted)]">
          <span>Texto</span>
          <input
            type="color"
            value={clip.fillColor}
            onChange={(e) => updateClip(clip.id, { fillColor: e.target.value })}
            className="w-full h-6 rounded border border-[var(--bc-border)]"
          />
        </label>
        <label className="space-y-0.5 text-[10px] text-[var(--bc-text-muted)]">
          <span>Resaltado</span>
          <input
            type="color"
            value={clip.highlightColor}
            onChange={(e) => updateClip(clip.id, { highlightColor: e.target.value })}
            className="w-full h-6 rounded border border-[var(--bc-border)]"
          />
        </label>
        <label className="space-y-0.5 text-[10px] text-[var(--bc-text-muted)]">
          <span>Contorno</span>
          <input
            type="color"
            value={clip.strokeColor}
            onChange={(e) => updateClip(clip.id, { strokeColor: e.target.value })}
            className="w-full h-6 rounded border border-[var(--bc-border)]"
          />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <label className="space-y-0.5">
          <span className="text-[10px] text-[var(--bc-text-muted)]">Pos. Y (%)</span>
          <input
            type="number"
            min={5}
            max={96}
            value={clip.positionYPercent}
            onChange={(e) => updateClip(clip.id, { positionYPercent: Number(e.target.value) || 84 })}
            className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
          />
        </label>
        <label className="space-y-0.5">
          <span className="text-[10px] text-[var(--bc-text-muted)]">Estilo</span>
          <select
            value={clip.styleVariant ?? 'default'}
            onChange={(e) => updateClip(clip.id, { styleVariant: e.target.value as CaptionStyleVariant })}
            className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
          >
            <option value="default">Clásico</option>
            <option value="minimal">Minimal</option>
            <option value="outline">Contorno</option>
            <option value="shadow">Con sombra</option>
            <option value="centered">Centrado</option>
            <option value="phrase">Por frase</option>
            <option value="chars">Caracteres</option>
          </select>
        </label>
        <label className="space-y-0.5">
          <span className="text-[10px] text-[var(--bc-text-muted)]">Animación</span>
          <select
            value={clip.animationPreset}
            onChange={(e) =>
              updateClip(clip.id, { animationPreset: e.target.value as CaptionTimelineItem['animationPreset'] })
            }
            className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
          >
            <option value="karaoke">Karaoke</option>
            <option value="word-scale">Escala palabra</option>
            <option value="block">Bloque destacado</option>
            <option value="bounce">Rebote</option>
            <option value="slide">Deslizar</option>
            <option value="typewriter">Escritura</option>
            <option value="fade">Fundido</option>
            <option value="pop">Pop</option>
            <option value="none">Ninguna</option>
          </select>
        </label>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={addPhrase}
          className="flex-1 h-7 flex items-center justify-center gap-1 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)]"
        >
          <Plus className="w-3 h-3" />
          <span>Frase</span>
        </button>
        <button
          type="button"
          onClick={() => setLyricsModalOpen((v) => !v)}
          className="flex-1 h-7 flex items-center justify-center gap-1 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)]"
          title="Pegar letra completa y dividir automáticamente"
        >
          <ListPlus className="w-3 h-3" />
          <span>Pegar letra</span>
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="h-7 px-2 flex items-center justify-center gap-1 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)]"
        >
          <Upload className="w-3 h-3" />
          <span>SRT</span>
        </button>
        <button
          type="button"
          disabled={clip.segments.length === 0}
          onClick={handleExportSrt}
          className="h-7 w-7 flex items-center justify-center rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] disabled:opacity-40"
          title="Exportar .srt"
        >
          <Download className="w-3 h-3" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".srt,.vtt,text/plain"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImportSrt(f);
            e.target.value = '';
          }}
        />
      </div>

      {/* Tap-to-Sync manual beat/lyrics cue marker */}
      {clip.segments.length > 0 && (
        <button
          type="button"
          onClick={handleTapSync}
          className="w-full h-7 flex items-center justify-center gap-1.5 rounded bg-[var(--bc-accent-soft)] border border-[var(--bc-accent)] text-[var(--bc-text-primary)] font-medium"
          title="Pulsa mientras reproduces para fijar el inicio de la siguiente frase al cabezal"
        >
          <Hand className="w-3.5 h-3.5 text-[var(--bc-accent)]" />
          <span>
            Marcar al ritmo ({Math.min(clip.segments.length, tapIndex + 1)}/{clip.segments.length})
          </span>
        </button>
      )}

      {lyricsModalOpen && (
        <div className="p-2 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] space-y-1.5">
          <textarea
            rows={4}
            value={lyricsDraft}
            onChange={(e) => setLyricsDraft(e.target.value)}
            placeholder="Pega aquí la letra o guion (una frase por línea)..."
            className="w-full p-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setLyricsModalOpen(false)}
              className="h-6 px-2 rounded border border-[var(--bc-border)]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleApplyLyrics}
              className="h-6 px-2.5 rounded bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] font-semibold"
            >
              Aplicar letra
            </button>
          </div>
        </div>
      )}

      {/* Phrase & per-word list */}
      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
        {clip.segments.map((seg) => (
          <div
            key={seg.id}
            className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular text-[var(--bc-text-muted)]">
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step={0.1}
                  value={Number((seg.startTicks / TICKS_PER_SECOND).toFixed(1))}
                  onChange={(e) => {
                    const startTicks = Math.max(0, Math.round((Number(e.target.value) || 0) * TICKS_PER_SECOND));
                    updateClip(clip.id, {
                      segments: clip.segments.map((s) =>
                        s.id === seg.id
                          ? { ...s, startTicks, words: buildWordsFromText(s.text, startTicks, Math.max(startTicks + 100000, s.endTicks)) }
                          : s
                      ),
                    });
                  }}
                  className="w-11 h-5 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                />
                <span>→</span>
                <input
                  type="number"
                  step={0.1}
                  value={Number((seg.endTicks / TICKS_PER_SECOND).toFixed(1))}
                  onChange={(e) => {
                    const endTicks = Math.max(seg.startTicks + 100000, Math.round((Number(e.target.value) || 0) * TICKS_PER_SECOND));
                    updateClip(clip.id, {
                      segments: clip.segments.map((s) =>
                        s.id === seg.id
                          ? { ...s, endTicks, words: buildWordsFromText(s.text, s.startTicks, endTicks) }
                          : s
                      ),
                    });
                  }}
                  className="w-11 h-5 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  updateClip(clip.id, { segments: clip.segments.filter((s) => s.id !== seg.id) }, 'Borrar frase')
                }
                className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
            <input
              type="text"
              value={seg.text}
              onChange={(e) => {
                const text = e.target.value;
                updateClip(clip.id, {
                  segments: clip.segments.map((s) =>
                    s.id === seg.id ? { ...s, text, words: buildWordsFromText(text, s.startTicks, s.endTicks) } : s
                  ),
                });
              }}
              className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
            />
            {seg.words.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {seg.words.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWordId(selectedWordId === w.id ? null : w.id)}
                    className={`px-1 py-0.5 rounded text-[10px] border ${
                      selectedWordId === w.id
                        ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                        : 'border-[var(--bc-border)]'
                    }`}
                    style={w.highlightColor ? { color: w.highlightColor } : undefined}
                  >
                    {w.text}
                  </button>
                ))}
              </div>
            )}
            {selectedWordId && seg.words.some((w) => w.id === selectedWordId) && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--bc-border-subtle)] text-[10px]">
                <span className="text-[var(--bc-text-muted)]">Color palabra seleccionada</span>
                <input
                  type="color"
                  value={seg.words.find((w) => w.id === selectedWordId)?.highlightColor ?? clip.highlightColor}
                  onChange={(e) => {
                    const color = e.target.value;
                    updateClip(clip.id, {
                      segments: clip.segments.map((s) =>
                        s.id === seg.id
                          ? {
                              ...s,
                              words: s.words.map((w) =>
                                w.id === selectedWordId ? { ...w, highlightColor: color } : w
                              ),
                            }
                          : s
                      ),
                    });
                  }}
                  className="h-5 w-7 rounded border border-[var(--bc-border)]"
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
