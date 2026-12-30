import { useEffect, useRef, useState } from 'react';
import { Mic, Play, Plus, Save, Square, Subtitles, Volume2, X } from 'lucide-react';
import {
  getBrowserVoices,
  loadSavedTtsPresets,
  saveTtsPreset,
  speakBrowserPreview,
  stopBrowserSpeech,
  SUPPORTED_TTS_LANGUAGES,
  synthesizeOfflineSpeechWav,
  type BrowserVoiceOption,
  type TtsEngineKind,
  type TtsPreset,
  type TtsSynthesisResult,
  type TtsVoiceProfileId,
} from '../../engines/audio/TextToSpeechEngine';
import { createId } from '../../core/utils/id';
import { useEditorStore } from '../../stores/editorStore';

const VOICE_PROFILES: ReadonlyArray<{ id: TtsVoiceProfileId; label: string }> = [
  { id: 'neutral-es', label: 'Voz neutra clara' },
  { id: 'narrator-warm', label: 'Narrador grave cálido' },
  { id: 'energetic-reel', label: 'Dinámica para Reels' },
  { id: 'soft-story', label: 'Suave / Storytelling' },
  { id: 'robot-synth', label: 'Sintético / HUD' },
];

export function TextToSpeechModal() {
  const open = useEditorStore((s) => s.ttsModalOpen);
  const setOpen = useEditorStore((s) => s.setTtsModalOpen);
  const importTtsResult = useEditorStore((s) => s.importTtsResult);

  const [text, setText] = useState(
    'Edita tus vídeos al ritmo de la música con transiciones reales, gráficos y subtítulos automáticos.'
  );
  const [engineKind, setEngineKind] = useState<TtsEngineKind>('offline-formant');
  const [language, setLanguage] = useState('es');
  const [profileId, setProfileId] = useState<TtsVoiceProfileId>('energetic-reel');
  const [browserVoices, setBrowserVoices] = useState<BrowserVoiceOption[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('');
  const [rate, setRate] = useState(1.08);
  const [pitch, setPitch] = useState(1.0);
  const [volume, setVolume] = useState(1.0);
  const [pauseMs, setPauseMs] = useState(180);
  const [presets, setPresets] = useState<TtsPreset[]>(() => loadSavedTtsPresets());

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [lastResult, setLastResult] = useState<TtsSynthesisResult | null>(null);
  const [addCaptions, setAddCaptions] = useState(true);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!open) {
      stopBrowserSpeech();
      audioElRef.current?.pause();
      setIsPreviewPlaying(false);
      return;
    }
    const refreshVoices = () => {
      const list = getBrowserVoices(language);
      setBrowserVoices(list);
      if (list.length > 0 && !list.some((v) => v.voiceURI === selectedVoiceUri)) {
        setSelectedVoiceUri(list[0].voiceURI);
      }
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }, [open, language, selectedVoiceUri]);

  if (!open) return null;

  const applyPreset = (p: TtsPreset) => {
    setLanguage(p.language);
    setProfileId(p.profileId);
    setRate(p.rate);
    setPitch(p.pitch);
    setVolume(p.volume);
    setPauseMs(p.pauseMs);
  };

  const handleSavePreset = () => {
    const newPreset: TtsPreset = {
      id: createId('tts'),
      name: `Mi voz (${Math.round(rate * 100)}%)`,
      language,
      profileId,
      rate,
      pitch,
      volume,
      pauseMs,
    };
    setPresets(saveTtsPreset(newPreset));
  };

  const handleSynthesize = async () => {
    setIsGenerating(true);
    try {
      const result = await synthesizeOfflineSpeechWav({
        text,
        profileId,
        rate,
        pitch,
        volume,
        pauseMs,
      });
      setLastResult(result);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePreviewToggle = async () => {
    if (isPreviewPlaying) {
      stopBrowserSpeech();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      }
      setIsPreviewPlaying(false);
      return;
    }

    if (engineKind === 'browser-speech') {
      const started = speakBrowserPreview({
        text,
        language,
        voiceURI: selectedVoiceUri,
        rate,
        pitch,
        volume,
        onEnd: () => setIsPreviewPlaying(false),
      });
      setIsPreviewPlaying(started);
      return;
    }

    let target = lastResult;
    if (!target) {
      target = await synthesizeOfflineSpeechWav({ text, profileId, rate, pitch, volume, pauseMs });
      setLastResult(target);
    }
    if (!audioElRef.current) {
      audioElRef.current = new Audio();
    }
    audioElRef.current.src = target.previewUrl;
    audioElRef.current.onended = () => setIsPreviewPlaying(false);
    setIsPreviewPlaying(true);
    await audioElRef.current.play().catch(() => setIsPreviewPlaying(false));
  };

  const handleImportToProject = async () => {
    setIsGenerating(true);
    try {
      const result =
        lastResult ??
        (await synthesizeOfflineSpeechWav({ text, profileId, rate, pitch, volume, pauseMs }));
      setLastResult(result);
      await importTtsResult(result, true, addCaptions);
      setOpen(false);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border-strong)] p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--bc-border-subtle)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[var(--bc-accent-soft)] flex items-center justify-center text-[var(--bc-accent)]">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--bc-text-primary)]">
                Generador de Texto a Voz y Subtítulos
              </h2>
              <p className="text-xs text-[var(--bc-text-muted)]">
                Convierte guiones en audio WAV importable al proyecto con sincronización automática de subtítulos.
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

        {/* Saved Presets */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11px] font-medium whitespace-nowrap shrink-0"
            >
              {p.name}
            </button>
          ))}
          <button
            type="button"
            onClick={handleSavePreset}
            className="px-2.5 py-1.5 rounded-lg border border-dashed border-[var(--bc-border-strong)] text-[11px] text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Save className="w-3 h-3" />
            <span>Guardar preset</span>
          </button>
        </div>

        {/* Guion */}
        <label className="block space-y-1.5 text-xs">
          <span className="font-medium text-[var(--bc-text-secondary)]">Texto o guion a locutar</span>
          <textarea
            rows={4}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setLastResult(null);
            }}
            className="w-full p-3 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-sm text-[var(--bc-text-primary)]"
          />
        </label>

        {/* Motor y Voz */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1 text-xs">
            <span className="text-[var(--bc-text-secondary)]">Motor de síntesis</span>
            <select
              value={engineKind}
              onChange={(e) => setEngineKind(e.target.value as TtsEngineKind)}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
            >
              <option value="offline-formant">Motor WAV local (Exportable)</option>
              <option value="browser-speech">Voz del sistema (Preescucha)</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="text-[var(--bc-text-secondary)]">Idioma</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
            >
              {SUPPORTED_TTS_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </label>

          {engineKind === 'offline-formant' ? (
            <label className="block space-y-1 text-xs">
              <span className="text-[var(--bc-text-secondary)]">Perfil de voz</span>
              <select
                value={profileId}
                onChange={(e) => {
                  setProfileId(e.target.value as TtsVoiceProfileId);
                  setLastResult(null);
                }}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
              >
                {VOICE_PROFILES.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block space-y-1 text-xs">
              <span className="text-[var(--bc-text-secondary)]">Voz del navegador</span>
              <select
                value={selectedVoiceUri}
                onChange={(e) => setSelectedVoiceUri(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
              >
                {browserVoices.length === 0 ? (
                  <option value="">Voz predeterminada</option>
                ) : (
                  browserVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>
                  ))
                )}
              </select>
            </label>
          )}
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <label className="block space-y-1">
            <span className="text-[var(--bc-text-muted)]">Velocidad ({rate.toFixed(2)}x)</span>
            <input
              type="range"
              min={0.6}
              max={1.8}
              step={0.04}
              value={rate}
              onChange={(e) => {
                setRate(Number(e.target.value));
                setLastResult(null);
              }}
              className="w-full accent-[var(--bc-accent)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[var(--bc-text-muted)]">Tono ({pitch.toFixed(2)})</span>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.04}
              value={pitch}
              onChange={(e) => {
                setPitch(Number(e.target.value));
                setLastResult(null);
              }}
              className="w-full accent-[var(--bc-accent)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[var(--bc-text-muted)]">Volumen ({Math.round(volume * 100)}%)</span>
            <input
              type="range"
              min={0.2}
              max={1.4}
              step={0.05}
              value={volume}
              onChange={(e) => {
                setVolume(Number(e.target.value));
                setLastResult(null);
              }}
              className="w-full accent-[var(--bc-accent)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[var(--bc-text-muted)]">Pausa frases ({pauseMs}ms)</span>
            <input
              type="range"
              min={60}
              max={500}
              step={20}
              value={pauseMs}
              onChange={(e) => {
                setPauseMs(Number(e.target.value));
                setLastResult(null);
              }}
              className="w-full accent-[var(--bc-accent)]"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--bc-text-primary)] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={addCaptions}
            onChange={(e) => setAddCaptions(e.target.checked)}
          />
          <Subtitles className="w-3.5 h-3.5 text-[var(--bc-accent)]" />
          <span>Generar pista de subtítulos sincronizados palabra por palabra</span>
        </label>

        {lastResult && (
          <div className="p-3 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-xs space-y-1">
            <div className="font-medium text-[var(--bc-text-primary)] flex items-center gap-2">
              <Volume2 className="w-3.5 h-3.5 text-[var(--bc-accent)]" />
              <span>Locución WAV lista · {lastResult.durationSec.toFixed(1)}s · {lastResult.segments.length} bloques de subtítulos</span>
            </div>
            <p className="text-[11px] text-[var(--bc-text-muted)]">{lastResult.notice}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--bc-border-subtle)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handlePreviewToggle()}
              className="h-9 px-4 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-xs font-medium flex items-center gap-1.5"
            >
              {isPreviewPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPreviewPlaying ? 'Detener' : 'Preescuchar'}</span>
            </button>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleSynthesize()}
              className="h-9 px-3.5 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-surface)] hover:bg-[var(--bc-bg-hover)] text-xs font-medium"
            >
              Generar WAV
            </button>
          </div>

          <button
            type="button"
            disabled={isGenerating || !text.trim()}
            onClick={() => void handleImportToProject()}
            className="h-9 px-4 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isGenerating ? 'Sintetizando...' : 'Insertar en la línea de tiempo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
