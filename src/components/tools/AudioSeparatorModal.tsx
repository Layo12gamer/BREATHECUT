import { useEffect, useRef, useState } from 'react';
import { AudioLines, Layers, Play, Square, Volume2, X } from 'lucide-react';
import { ticksToSeconds } from '../../core/timeline/timebase';
import {
  separateAudioStems,
  type AudioSeparationOutcome,
  type StemKind,
} from '../../engines/audio/AudioSeparator';
import { useEditorStore } from '../../stores/editorStore';

const STEM_OPTIONS: ReadonlyArray<{ kind: StemKind; label: string; hint: string }> = [
  { kind: 'vocals', label: 'Voz principal', hint: 'Banda media-central (290Hz–4.2kHz)' },
  { kind: 'instrumental', label: 'Instrumental / Música', hint: 'Base estéreo sin voz central' },
  { kind: 'bass', label: 'Bajo y subgraves', hint: 'Frecuencias bajo 190Hz' },
  { kind: 'percussion', label: 'Percusión y transitorios', hint: 'Ataques rítmicos y agudos' },
];

export function AudioSeparatorModal() {
  const open = useEditorStore((s) => s.separatorModalOpen);
  const setOpen = useEditorStore((s) => s.setSeparatorModalOpen);
  const project = useEditorStore((s) => s.project);
  const previewUrls = useEditorStore((s) => s.previewUrls);
  const importSeparatedStems = useEditorStore((s) => s.importSeparatedStems);

  const audioSources = project.media.filter(
    (m) => (m.type === 'audio' || m.type === 'video') && Boolean(previewUrls[m.id])
  );

  const [selectedMediaId, setSelectedMediaId] = useState<string>('');
  const [selectedKinds, setSelectedKinds] = useState<StemKind[]>([
    'vocals',
    'instrumental',
    'bass',
    'percussion',
  ]);
  const [importKinds, setImportKinds] = useState<StemKind[]>([
    'vocals',
    'instrumental',
    'bass',
    'percussion',
  ]);
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [outcome, setOutcome] = useState<AudioSeparationOutcome | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playingStem, setPlayingStem] = useState<StemKind | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      audioRef.current?.pause();
      setPlayingStem(null);
      return;
    }
    if (!selectedMediaId && audioSources.length > 0) {
      setSelectedMediaId(audioSources[0].id);
    }
  }, [open, audioSources, selectedMediaId]);

  if (!open) return null;

  const toggleKind = (kind: StemKind) => {
    setSelectedKinds((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  };

  const toggleImportKind = (kind: StemKind) => {
    setImportKinds((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  };

  const handleRun = async () => {
    const src = audioSources.find((m) => m.id === selectedMediaId);
    const url = src ? previewUrls[src.id] : undefined;
    if (!src || !url || selectedKinds.length === 0) return;

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setIsRunning(true);
    setErrorMsg(null);
    setOutcome(null);
    setProgress(2);
    setStageLabel('Iniciando análisis espectral...');

    try {
      const res = await separateAudioStems({
        sourceName: src.displayName,
        url,
        selectedKinds,
        signal: ctrl.signal,
        onProgress: (pct, lbl) => {
          setProgress(pct);
          setStageLabel(lbl);
        },
      });
      setOutcome(res);
      setImportKinds(res.stems.map((s) => s.kind));
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMsg(err instanceof Error ? err.message : 'No se pudo procesar el audio.');
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleTogglePlayStem = async (kind: StemKind, url: string) => {
    if (playingStem === kind) {
      audioRef.current?.pause();
      setPlayingStem(null);
      return;
    }
    if (!audioRef.current) audioRef.current = new Audio();
    audioRef.current.src = url;
    audioRef.current.onended = () => setPlayingStem(null);
    setPlayingStem(kind);
    await audioRef.current.play().catch(() => setPlayingStem(null));
  };

  const handleImportSelected = async () => {
    if (!outcome) return;
    const chosen = outcome.stems.filter((s) => importKinds.includes(s.kind));
    if (chosen.length === 0) return;
    await importSeparatedStems(chosen);
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border-strong)] p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--bc-border-subtle)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[var(--bc-accent-soft)] flex items-center justify-center text-[var(--bc-accent)]">
              <AudioLines className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--bc-text-primary)]">
                Separador Inteligente de Audio (Stems)
              </h2>
              <p className="text-xs text-[var(--bc-text-muted)]">
                Extrae pistas independientes de voz, instrumental, bajo y percusión con procesamiento DSP local.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-8 h-8 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {audioSources.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-[var(--bc-border)] text-center text-xs text-[var(--bc-text-muted)]">
            Importa primero un clip de audio o vídeo en la biblioteca para separar sus pistas.
          </div>
        ) : (
          <>
            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-[var(--bc-text-secondary)]">Fuente multimedia</span>
              <select
                value={selectedMediaId}
                onChange={(e) => {
                  setSelectedMediaId(e.target.value);
                  setOutcome(null);
                }}
                disabled={isRunning}
                className="w-full h-9 px-3 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
              >
                {audioSources.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} ({ticksToSeconds(m.durationTicks ?? 0).toFixed(1)}s)
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STEM_OPTIONS.map((opt) => {
                const checked = selectedKinds.includes(opt.kind);
                return (
                  <label
                    key={opt.kind}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer text-xs transition-colors ${
                      checked
                        ? 'bg-[var(--bc-accent-soft)] border-[var(--bc-accent)]'
                        : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isRunning}
                      onChange={() => toggleKind(opt.kind)}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-semibold text-[var(--bc-text-primary)]">{opt.label}</div>
                      <div className="text-[11px] text-[var(--bc-text-muted)]">{opt.hint}</div>
                    </div>
                  </label>
                );
              })}
            </div>

            {isRunning && (
              <div className="space-y-1.5 p-3 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--bc-text-primary)] font-medium">{stageLabel}</span>
                  <span className="tabular-nums text-[var(--bc-text-muted)]">{progress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bc-bg-input)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--bc-accent)] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
                {errorMsg}
              </div>
            )}

            {outcome && (
              <div className="space-y-2.5">
                <p className="text-[11px] text-[var(--bc-text-muted)]">{outcome.disclaimer}</p>
                {outcome.stems.map((stem) => {
                  const isPlaying = playingStem === stem.kind;
                  const checked = importKinds.includes(stem.kind);
                  return (
                    <div
                      key={stem.kind}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)]"
                    >
                      <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleImportKind(stem.kind)}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[var(--bc-text-primary)] flex items-center gap-1.5">
                            <Volume2 className="w-3.5 h-3.5 text-[var(--bc-accent)]" />
                            <span>{stem.label}</span>
                          </div>
                          <div className="mt-1 flex items-end gap-0.5 h-5">
                            {stem.waveformSamples.slice(0, 40).map((pk, idx) => (
                              <span
                                key={idx}
                                className="flex-1 rounded-sm bg-[var(--bc-accent)]/70"
                                style={{ height: `${Math.max(12, Math.round(pk * 100))}%` }}
                              />
                            ))}
                          </div>
                        </div>
                      </label>

                      <button
                        type="button"
                        onClick={() => void handleTogglePlayStem(stem.kind, stem.previewUrl)}
                        className="h-8 px-3 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-surface)] hover:bg-[var(--bc-bg-hover)] text-xs font-medium flex items-center gap-1.5 shrink-0"
                      >
                        {isPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        <span>{isPlaying ? 'Parar' : 'Escuchar'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--bc-border-subtle)]">
              {isRunning ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="h-9 px-4 rounded-lg border border-rose-500/40 text-rose-400 text-xs font-medium"
                >
                  Cancelar proceso
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!selectedMediaId || selectedKinds.length === 0}
                  onClick={() => void handleRun()}
                  className="h-9 px-4 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-xs font-semibold disabled:opacity-50"
                >
                  {outcome ? 'Volver a separar' : 'Analizar y separar pistas'}
                </button>
              )}

              <button
                type="button"
                disabled={!outcome || importKinds.length === 0 || isRunning}
                onClick={() => void handleImportSelected()}
                className="h-9 px-4 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Importar pistas al timeline</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
