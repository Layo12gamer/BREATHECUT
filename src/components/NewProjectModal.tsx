import { useState, type FormEvent } from 'react';
import {
  Check,
  Eye,
  Film,
  Grid3x3,
  Layers,
  Mic,
  Palette,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import {
  CHECKERBOARD_CSS,
  DEFAULT_PROJECT_BACKGROUND,
  PROJECT_BACKGROUND_PRESETS,
  describeProjectBackground,
  projectBackgroundToCss,
} from '../core/project/backgrounds';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_FRAME_RATE,
  FRAME_RATE_PRESETS,
  RESOLUTION_PRESETS,
} from '../core/project/defaults';
import type { ProjectStarterTracksPreset } from '../core/project/schema';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { ProjectBackgroundConfig, ProjectBackgroundKind } from '../types/project';

const STARTER_PRESETS: ReadonlyArray<{
  id: ProjectStarterTracksPreset;
  label: string;
  tracksLabel: string;
  desc: string;
  icon: typeof Film;
}> = [
  {
    id: 'standard',
    label: 'Estándar',
    tracksLabel: 'V1 + A1',
    desc: 'Montaje rápido de vídeo y audio.',
    icon: Film,
  },
  {
    id: 'video-text',
    label: 'Vídeo y Títulos',
    tracksLabel: 'T1 + V1 + A1',
    desc: 'Listo para subtítulos y motion graphics.',
    icon: Type,
  },
  {
    id: 'podcast',
    label: 'Podcast / Voz',
    tracksLabel: 'V1 + Voz + Música',
    desc: 'Canal dedicado para locución y música.',
    icon: Mic,
  },
];

function AspectPreviewGlyph({ ratio }: { ratio: string }) {
  const dims =
    ratio === '9:16'
      ? 'w-2.5 h-4'
      : ratio === '1:1'
        ? 'w-3.5 h-3.5'
        : ratio === '4:5'
          ? 'w-3 h-3.5'
          : ratio === '21:9'
            ? 'w-5 h-2.5'
            : 'w-4 h-2.5';
  return <span className={`inline-block rounded-[2px] border border-current ${dims} shrink-0`} />;
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

export function NewProjectModal() {
  const open = useEditorStore((s) => s.newProjectModalOpen);
  const setOpen = useEditorStore((s) => s.setNewProjectModalOpen);
  const createProject = useEditorStore((s) => s.createProject);
  const isDirty = useEditorStore((s) => s.isDirty);
  const defaultDir = usePreferencesStore((s) => s.preferences.defaultProjectDirectoryLabel);
  const defaultSampleRate = usePreferencesStore((s) => s.preferences.defaultAudioSampleRate);

  const [name, setName] = useState('Nuevo proyecto');
  const [storageLocation, setStorageLocation] = useState(defaultDir);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [resolutionId, setResolutionId] = useState(RESOLUTION_PRESETS[0].id);
  const [customWidth, setCustomWidth] = useState(1920);
  const [customHeight, setCustomHeight] = useState(1080);
  const [useCustomRes, setUseCustomRes] = useState(false);
  const [frameRateLabel, setFrameRateLabel] = useState(DEFAULT_FRAME_RATE.label);
  const [sampleRate, setSampleRate] = useState<44100 | 48000 | 96000>(defaultSampleRate);
  const [starterPreset, setStarterPreset] = useState<ProjectStarterTracksPreset>('standard');
  const [background, setBackground] = useState<ProjectBackgroundConfig>(DEFAULT_PROJECT_BACKGROUND);

  const [showSafeGuides, setShowSafeGuides] = useState(true);
  const [showSampleOverlay, setShowSampleOverlay] = useState(true);

  if (!open) return null;

  const resPreset = RESOLUTION_PRESETS.find((r) => r.id === resolutionId);
  const resolvedWidth = useCustomRes
    ? Math.max(128, Math.min(7680, Math.round(customWidth) || 1920))
    : (resPreset?.resolution.width ?? 1920);
  const resolvedHeight = useCustomRes
    ? Math.max(128, Math.min(4320, Math.round(customHeight) || 1080))
    : (resPreset?.resolution.height ?? 1080);

  const handleAspectChange = (ar: string) => {
    setAspectRatio(ar);
    const preset = ASPECT_RATIO_PRESETS.find((p) => p.id === ar);
    if (preset) {
      setCustomWidth(preset.width);
      setCustomHeight(preset.height);
      const match = RESOLUTION_PRESETS.find(
        (r) => r.resolution.width === preset.width && r.resolution.height === preset.height
      );
      if (match) {
        setResolutionId(match.id);
        setUseCustomRes(false);
      } else {
        setUseCustomRes(true);
      }
    }
  };

  const patchBackground = (patch: Partial<ProjectBackgroundConfig>) => {
    setBackground((prev) => ({
      ...prev,
      ...patch,
      presetId: patch.presetId !== undefined ? patch.presetId : undefined,
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const fr = FRAME_RATE_PRESETS.find((f) => f.label === frameRateLabel) ?? DEFAULT_FRAME_RATE;
    const bgColor =
      background.kind === 'transparent' ? '#000000' : background.primaryColor || '#07080B';

    createProject({
      name: name.trim() || 'Proyecto sin título',
      storageLocation: storageLocation.trim(),
      resolution: { width: resolvedWidth, height: resolvedHeight },
      frameRate: fr,
      aspectRatioLabel: aspectRatio,
      audioSampleRate: sampleRate,
      background,
      backgroundColor: bgColor,
      initialTracksPreset: starterPreset,
    });
    setName('Nuevo proyecto');
  };

  const starterInfo = STARTER_PRESETS.find((s) => s.id === starterPreset) ?? STARTER_PRESETS[0];
  const bgCss = projectBackgroundToCss(background);
  const sampleDarkText =
    background.kind !== 'transparent' && isLightHex(background.primaryColor);
  const isPortraitPreview = resolvedHeight > resolvedWidth;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[var(--bc-bg-panel)] border border-[var(--bc-border-strong)] rounded-[var(--bc-radius-panel,16px)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--bc-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-[var(--bc-radius-btn,10px)] flex items-center justify-center shrink-0"
              style={{
                background: 'var(--bc-button-fill)',
                color: 'var(--bc-button-contrast)',
              }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="new-project-title" className="font-display text-[15px] font-semibold leading-tight">
                Crear nuevo proyecto
              </h2>
              <p className="text-[11px] text-[var(--bc-text-muted)] truncate">
                Define formato, pistas iniciales y el fondo del lienzo antes de abrir el editor.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
            className="h-7 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-column body */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left column: configuration */}
          <div className="flex-1 min-w-0 overflow-y-auto p-5 space-y-5">
            {isDirty && (
              <p
                className="text-[12px] rounded px-3 py-2 border"
                style={{
                  backgroundColor: 'var(--bc-warn-bg)',
                  borderColor: 'var(--bc-warn-border)',
                  color: 'var(--bc-warn-text)',
                }}
              >
                El proyecto actual tiene cambios sin guardar. Guarda antes si deseas conservarlos.
              </p>
            )}

            {/* Name & location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1.5">
                <span className="block text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  Nombre del proyecto
                </span>
                <input
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Mi secuencia"
                  className="w-full h-9 px-3 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[13px] focus:border-[var(--bc-accent)] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  Carpeta de referencia (opcional)
                </span>
                <input
                  type="text"
                  value={storageLocation}
                  onChange={(e) => setStorageLocation(e.target.value)}
                  placeholder="Ej. D:\Proyectos\Cliente_01"
                  className="w-full h-9 px-3 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px] focus:border-[var(--bc-accent)] focus:outline-none"
                />
              </label>
            </div>

            {/* Starter track template */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  <Layers className="w-3.5 h-3.5" style={{ color: 'var(--bc-accent-text)' }} />
                  <span>Estructura inicial de pistas</span>
                </span>
                <span className="text-[11px] font-mono-tabular text-[var(--bc-text-muted)]">
                  {starterInfo.tracksLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {STARTER_PRESETS.map((preset) => {
                  const Icon = preset.icon;
                  const active = starterPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setStarterPreset(preset.id)}
                      className="text-left p-2.5 rounded-[var(--bc-radius-btn,10px)] border transition-colors"
                      style={
                        active
                          ? {
                              borderColor: 'var(--bc-accent)',
                              backgroundColor: 'var(--bc-accent-soft)',
                            }
                          : {
                              borderColor: 'var(--bc-border)',
                              backgroundColor: 'var(--bc-bg-elevated)',
                            }
                      }
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5 text-[12px] font-semibold">
                          <Icon
                            className="w-3.5 h-3.5 shrink-0"
                            style={active ? { color: 'var(--bc-accent-text)' } : undefined}
                          />
                          <span>{preset.label}</span>
                        </span>
                        <span className="text-[10px] font-mono-tabular text-[var(--bc-text-muted)]">
                          {preset.tracksLabel}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-[var(--bc-text-muted)] mt-1 leading-snug">
                        {preset.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio & Resolution */}
            <div className="space-y-3 pt-1 border-t border-[var(--bc-border-subtle)]">
              <div className="space-y-1.5">
                <span className="block text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  Relación de aspecto
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {ASPECT_RATIO_PRESETS.map((ar) => {
                    const active = aspectRatio === ar.id;
                    return (
                      <button
                        key={ar.id}
                        type="button"
                        onClick={() => handleAspectChange(ar.id)}
                        className="h-9 px-2 rounded-[var(--bc-radius-btn,10px)] text-[11.5px] font-medium border flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        style={
                          active
                            ? {
                                background: 'var(--bc-button-fill)',
                                color: 'var(--bc-button-contrast)',
                                borderColor: 'transparent',
                              }
                            : {
                                backgroundColor: 'var(--bc-bg-elevated)',
                                borderColor: 'var(--bc-border)',
                                color: 'var(--bc-text-secondary)',
                              }
                        }
                      >
                        <AspectPreviewGlyph ratio={ar.id} />
                        <span className="tabular-nums">{ar.id}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[var(--bc-text-secondary)]">
                      Resolución del lienzo
                    </span>
                    <button
                      type="button"
                      onClick={() => setUseCustomRes((v) => !v)}
                      className="text-[11px] font-medium hover:underline"
                      style={{ color: 'var(--bc-accent-text)' }}
                    >
                      {useCustomRes ? 'Usar predefinida' : 'Medidas manuales'}
                    </button>
                  </div>

                  {useCustomRes ? (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={128}
                        max={7680}
                        aria-label="Ancho en píxeles"
                        value={customWidth}
                        onChange={(e) => setCustomWidth(Number(e.target.value))}
                        className="w-full h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[12.5px] tabular-nums"
                      />
                      <input
                        type="number"
                        min={128}
                        max={4320}
                        aria-label="Alto en píxeles"
                        value={customHeight}
                        onChange={(e) => setCustomHeight(Number(e.target.value))}
                        className="w-full h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[12.5px] tabular-nums"
                      />
                    </div>
                  ) : (
                    <select
                      value={resolutionId}
                      onChange={(e) => {
                        setResolutionId(e.target.value);
                        const preset = RESOLUTION_PRESETS.find((r) => r.id === e.target.value);
                        if (preset) setAspectRatio(preset.aspectRatio);
                      }}
                      className="w-full h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[12px] focus:border-[var(--bc-accent)] focus:outline-none"
                    >
                      {RESOLUTION_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="block text-[11px] font-medium text-[var(--bc-text-secondary)]">
                      FPS
                    </span>
                    <select
                      value={frameRateLabel}
                      onChange={(e) => setFrameRateLabel(e.target.value)}
                      className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[12px] tabular-nums focus:border-[var(--bc-accent)] focus:outline-none"
                    >
                      {FRAME_RATE_PRESETS.map((fr) => (
                        <option key={fr.label} value={fr.label}>
                          {fr.label.replace(' fps', '')}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="block text-[11px] font-medium text-[var(--bc-text-secondary)]">
                      Audio
                    </span>
                    <select
                      value={sampleRate}
                      onChange={(e) => setSampleRate(Number(e.target.value) as 44100 | 48000 | 96000)}
                      className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[12px] tabular-nums focus:border-[var(--bc-accent)] focus:outline-none"
                    >
                      <option value={44100}>44.1 k</option>
                      <option value={48000}>48 k</option>
                      <option value={96000}>96 k</option>
                    </select>
                  </label>
                </div>
              </div>
            </div>

            {/* Predefined Canvas Backgrounds */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--bc-border-subtle)]">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  <Palette className="w-3.5 h-3.5" style={{ color: 'var(--bc-accent-text)' }} />
                  <span>Fondo inicial predefinido del lienzo</span>
                </span>
                <span className="text-[11px] font-medium" style={{ color: 'var(--bc-accent-text)' }}>
                  {describeProjectBackground(background)}
                </span>
              </div>

              {/* Preset Swatches */}
              <div className="grid grid-cols-3 gap-2">
                {PROJECT_BACKGROUND_PRESETS.map((preset) => {
                  const selected = background.presetId === preset.id;
                  const swatchCss = projectBackgroundToCss(preset.config);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setBackground({ ...preset.config })}
                      className="group text-left p-1.5 rounded-[var(--bc-radius-btn,10px)] border transition-colors bg-[var(--bc-bg-elevated)]"
                      style={
                        selected
                          ? {
                              borderColor: 'var(--bc-accent)',
                              backgroundColor: 'var(--bc-accent-soft)',
                            }
                          : { borderColor: 'var(--bc-border)' }
                      }
                    >
                      <div
                        className="relative h-9 rounded-md border border-[var(--bc-border)] overflow-hidden"
                        style={{ background: swatchCss }}
                      >
                        {selected && (
                          <span
                            className="absolute right-1 top-1 w-4 h-4 rounded-full flex items-center justify-center shadow"
                            style={{
                              background: 'var(--bc-button-fill)',
                              color: 'var(--bc-button-contrast)',
                            }}
                          >
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="mt-1 px-0.5">
                        <div className="text-[11px] font-semibold truncate text-[var(--bc-text-primary)]">
                          {preset.name}
                        </div>
                        <div className="text-[9.5px] text-[var(--bc-text-muted)] truncate">
                          {preset.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Custom Background Fine Tuning */}
              <div className="p-2.5 rounded-[var(--bc-radius-btn,10px)] bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[var(--bc-text-secondary)]">
                    Personalizar tipo de fondo
                  </span>
                  <div className="flex items-center gap-0.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] p-0.5">
                    {([
                      ['solid', 'Sólido'],
                      ['linear', 'Degradado'],
                      ['radial', 'Radial'],
                      ['transparent', 'Alfa'],
                    ] as ReadonlyArray<[ProjectBackgroundKind, string]>).map(([kind, lbl]) => {
                      const active = background.kind === kind;
                      return (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => patchBackground({ kind })}
                          className="h-6 px-2 rounded text-[10.5px] font-medium transition-colors"
                          style={
                            active
                              ? {
                                  background: 'var(--bc-button-fill)',
                                  color: 'var(--bc-button-contrast)',
                                }
                              : { color: 'var(--bc-text-muted)' }
                          }
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {background.kind !== 'transparent' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-center text-[11px]">
                    <label className="flex items-center gap-2 bg-[var(--bc-bg-input)] border border-[var(--bc-border)] rounded px-2 h-8">
                      <input
                        type="color"
                        value={background.primaryColor}
                        onChange={(e) => patchBackground({ primaryColor: e.target.value })}
                        className="w-5 h-5 rounded border border-[var(--bc-border)] bg-transparent shrink-0"
                      />
                      <span className="font-mono-tabular text-[10.5px] truncate">
                        {background.primaryColor.toUpperCase()}
                      </span>
                    </label>

                    {(background.kind === 'linear' || background.kind === 'radial') && (
                      <label className="flex items-center gap-2 bg-[var(--bc-bg-input)] border border-[var(--bc-border)] rounded px-2 h-8">
                        <input
                          type="color"
                          value={background.secondaryColor}
                          onChange={(e) => patchBackground({ secondaryColor: e.target.value })}
                          className="w-5 h-5 rounded border border-[var(--bc-border)] bg-transparent shrink-0"
                        />
                        <span className="font-mono-tabular text-[10.5px] truncate">
                          {background.secondaryColor.toUpperCase()}
                        </span>
                      </label>
                    )}

                    {background.kind === 'linear' && (
                      <label className="sm:col-span-2 flex items-center gap-2 text-[10.5px] text-[var(--bc-text-muted)]">
                        <span className="shrink-0">Ángulo</span>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          step={5}
                          value={background.angleDeg}
                          onChange={(e) => patchBackground({ angleDeg: Number(e.target.value) })}
                          className="flex-1 bc-slider"
                        />
                        <span className="font-mono-tabular w-8 text-right">{background.angleDeg}°</span>
                      </label>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right column: Live scaled studio preview */}
          <div className="w-full lg:w-[340px] shrink-0 bg-[var(--bc-bg-stage)] border-t lg:border-t-0 lg:border-l border-[var(--bc-border)] p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--bc-text-muted)]">
                  Vista previa en vivo
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowSafeGuides((v) => !v)}
                    title="Mostrar guías de encuadre"
                    className="h-6 px-2 rounded border text-[10.5px] flex items-center gap-1 transition-colors"
                    style={
                      showSafeGuides
                        ? {
                            borderColor: 'var(--bc-accent)',
                            backgroundColor: 'var(--bc-accent-soft)',
                            color: 'var(--bc-accent-text)',
                          }
                        : {
                            borderColor: 'var(--bc-border)',
                            color: 'var(--bc-text-muted)',
                          }
                    }
                  >
                    <Grid3x3 className="w-3 h-3" />
                    <span>Guías</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSampleOverlay((v) => !v)}
                    title="Mostrar referencia visual de texto"
                    className="h-6 px-2 rounded border text-[10.5px] flex items-center gap-1 transition-colors"
                    style={
                      showSampleOverlay
                        ? {
                            borderColor: 'var(--bc-accent)',
                            backgroundColor: 'var(--bc-accent-soft)',
                            color: 'var(--bc-accent-text)',
                          }
                        : {
                            borderColor: 'var(--bc-border)',
                            color: 'var(--bc-text-muted)',
                          }
                    }
                  >
                    <Eye className="w-3 h-3" />
                    <span>Ejemplo</span>
                  </button>
                </div>
              </div>

              {/* Scaled aspect stage */}
              <div className="h-[220px] rounded-[var(--bc-radius-card,12px)] border border-[var(--bc-border)] bg-[var(--bc-bg-base)] p-3 flex items-center justify-center overflow-hidden">
                <div
                  className="relative rounded-md border border-[var(--bc-border-strong)] shadow-2xl overflow-hidden flex items-center justify-center transition-all duration-200"
                  style={{
                    aspectRatio: `${resolvedWidth} / ${resolvedHeight}`,
                    width: isPortraitPreview ? 'auto' : '100%',
                    height: isPortraitPreview ? '100%' : 'auto',
                    maxWidth: '100%',
                    maxHeight: '100%',
                    background:
                      background.kind === 'transparent' ? CHECKERBOARD_CSS : bgCss,
                  }}
                >
                  {background.kind !== 'transparent' && (background.vignette ?? 0) > 0.01 && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background: `radial-gradient(circle at center, transparent 35%, rgba(0,0,0,${(background.vignette ?? 0).toFixed(2)}) 100%)`,
                      }}
                    />
                  )}

                  {showSafeGuides && (
                    <div className="absolute inset-0 pointer-events-none">
                      <div className="absolute inset-[10%] border border-dashed border-white/25" />
                      <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/15" />
                      <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/15" />
                      <div className="absolute top-1/3 left-0 right-0 h-px bg-white/15" />
                      <div className="absolute top-2/3 left-0 right-0 h-px bg-white/15" />
                    </div>
                  )}

                  {showSampleOverlay && (
                    <div
                      className={`relative z-10 text-center px-3 pointer-events-none select-none ${
                        sampleDarkText ? 'text-[#0F172A]' : 'text-white'
                      }`}
                    >
                      <div className="font-display font-bold text-[14px] tracking-tight leading-tight">
                        {name.trim() || 'Nuevo proyecto'}
                      </div>
                      <div className="text-[10px] opacity-75 font-mono-tabular mt-0.5">
                        {resolvedWidth} × {resolvedHeight} · {aspectRatio}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Technical Spec Sheet + Actions */}
            <div className="space-y-3">
              <div className="rounded-[var(--bc-radius-card,12px)] border border-[var(--bc-border)] bg-[var(--bc-bg-panel)] divide-y divide-[var(--bc-border-subtle)] text-[11.5px] px-3">
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--bc-text-muted)]">Lienzo</span>
                  <span className="font-mono-tabular font-medium">
                    {resolvedWidth} × {resolvedHeight} ({aspectRatio})
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--bc-text-muted)]">Cadencia y audio</span>
                  <span className="font-mono-tabular font-medium">
                    {frameRateLabel} · {(sampleRate / 1000).toFixed(1).replace('.0', '')} kHz
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--bc-text-muted)]">Fondo inicial</span>
                  <span className="font-medium truncate max-w-[165px]">
                    {describeProjectBackground(background)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--bc-text-muted)]">Pistas</span>
                  <span className="font-mono-tabular font-medium">{starterInfo.tracksLabel}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-9 px-3.5 rounded-[var(--bc-radius-btn,10px)] border border-[var(--bc-border)] text-[12.5px] font-medium text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 h-9 px-4 rounded-[var(--bc-radius-btn,10px)] text-[12.5px] font-semibold transition-opacity hover:opacity-95"
                  style={{
                    background: 'var(--bc-button-fill)',
                    color: 'var(--bc-button-contrast)',
                  }}
                >
                  Crear proyecto
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
