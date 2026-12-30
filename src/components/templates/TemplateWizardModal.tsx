import { useEffect, useState } from 'react';
import { Image as ImageIcon, Music, Sparkles, X } from 'lucide-react';
import { detectMediaType } from '../../core/media/formats';
import { inspectMediaAsset } from '../../core/media/inspector';
import { ticksToSeconds } from '../../core/timeline/timebase';
import { createId } from '../../core/utils/id';
import { registerSessionFile } from '../../services/platform';
import {
  VIRAL_TEMPLATE_CATALOG,
  type ViralTemplateDefinition,
} from '../../engines/templates/TemplateCatalog';
import { useEditorStore } from '../../stores/editorStore';
import type { MediaReference } from '../../types/media';
import type { TextAnimationMode } from '../../types/timeline';

const FONT_OPTIONS = [
  'Inter',
  'Manrope',
  'DM Sans',
  'Space Grotesk',
  'Georgia',
  'Impact',
  'JetBrains Mono',
];

const TEXT_ANIM_OPTIONS: ReadonlyArray<{ value: TextAnimationMode; label: string }> = [
  { value: 'pulse', label: 'Pulso al ritmo' },
  { value: 'word', label: 'Palabra por palabra' },
  { value: 'bounce-chars', label: 'Rebote de caracteres' },
  { value: 'typewriter', label: 'Máquina de escribir' },
  { value: 'beat-step', label: 'Golpe por frase (Beat Step)' },
  { value: 'scale-chars', label: 'Escala progresiva' },
  { value: 'rotate-chars', label: 'Rotación por carácter' },
  { value: 'horizontal-shift', label: 'Desplazamiento lateral' },
  { value: 'jitter', label: 'Vibración rápida' },
  { value: 'none', label: 'Estático limpio' },
];

async function fileToMediaRef(file: File): Promise<{ file: File; mediaRef: MediaReference; previewUrl: string }> {
  const picked = registerSessionFile(file);
  const type = detectMediaType(file.name) ?? (file.type.startsWith('audio/') ? 'audio' : 'image');
  const result = await inspectMediaAsset({
    name: picked.name,
    type,
    previewUrl: picked.previewUrl,
    fileObject: file,
  });
  const mediaRef: MediaReference = {
    id: createId('med'),
    originalPath: picked.path,
    displayName: picked.name,
    type,
    fileSizeBytes: picked.sizeBytes,
    lastModifiedMs: picked.lastModifiedMs,
    durationTicks: result.durationTicks,
    width: result.width,
    height: result.height,
    frameRate: result.frameRate,
    videoInfo: result.videoInfo,
    audioInfo: result.audioInfo,
    containerInfo: result.containerInfo,
    availability: 'available',
    availabilityError: null,
    thumbnailDataUrl: result.thumbnailDataUrl,
    proxy: { enabled: false, proxyPath: null, width: null, height: null, status: 'none' },
    importedAt: new Date().toISOString(),
  };
  return {
    file,
    mediaRef,
    previewUrl: picked.previewUrl ?? '',
  };
}

export function TemplateWizardModal() {
  const templateId = useEditorStore((s) => s.templateWizardTemplateId);
  const setTemplateWizardTemplateId = useEditorStore((s) => s.setTemplateWizardTemplateId);
  const createProjectFromTemplate = useEditorStore((s) => s.createProjectFromTemplate);

  const template: ViralTemplateDefinition | undefined = VIRAL_TEMPLATE_CATALOG.find(
    (t) => t.id === templateId
  );

  const [projectName, setProjectName] = useState('');
  const [aspectRatio, setAspectRatio] = useState<ViralTemplateDefinition['aspectRatio']>('9:16');
  const [backgroundColor, setBackgroundColor] = useState('#8ACE00');
  const [textColor, setTextColor] = useState('#0A0A0A');
  const [accentColor, setAccentColor] = useState('#38BDF8');
  const [cuesText, setCuesText] = useState('');
  const [fontFamily, setFontFamily] = useState('Manrope');
  const [fontSizePx, setFontSizePx] = useState(72);
  const [textCase, setTextCase] = useState<'none' | 'lowercase' | 'uppercase'>('none');
  const [textAnimMode, setTextAnimMode] = useState<TextAnimationMode>('pulse');
  const [durationSec, setDurationSec] = useState(15);
  const [enableAudioReactive, setEnableAudioReactive] = useState(true);
  const [fitToAudioDuration, setFitToAudioDuration] = useState(true);

  const [audioUpload, setAudioUpload] = useState<{ file: File; mediaRef: MediaReference } | null>(null);
  const [photoUploads, setPhotoUploads] = useState<Array<{ file: File; mediaRef: MediaReference }>>([]);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (!template) return;
    setProjectName(template.name);
    setAspectRatio(template.aspectRatio);
    setBackgroundColor(template.previewStyle.primaryColor);
    setTextColor(template.previewStyle.textColor);
    setAccentColor(template.previewStyle.accentColor);
    setCuesText(template.previewStyle.sampleLines.join('\n'));
    setFontFamily(template.previewStyle.fontFamily);
    setFontSizePx(template.isBratStyle ? 86 : 68);
    setTextCase(template.previewStyle.textCase);
    setTextAnimMode(template.previewStyle.animStyle);
    setDurationSec(template.recommendedDurationSec);
    setEnableAudioReactive(Boolean(template.supportsAudioReactive));
    setFitToAudioDuration(true);
    setAudioUpload(null);
    setPhotoUploads([]);
  }, [template]);

  if (!template) return null;

  const handleAudioPick = async (file: File | undefined) => {
    if (!file) return;
    const item = await fileToMediaRef(file);
    setAudioUpload({ file: item.file, mediaRef: item.mediaRef });
    if (item.mediaRef.durationTicks && fitToAudioDuration) {
      setDurationSec(Math.max(4, Math.round(ticksToSeconds(item.mediaRef.durationTicks))));
    }
  };

  const handlePhotosPick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const items = await Promise.all(Array.from(files).slice(0, 12).map((f) => fileToMediaRef(f)));
    setPhotoUploads((prev) => [...prev, ...items.map((x) => ({ file: x.file, mediaRef: x.mediaRef }))]);
  };

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      const lines = cuesText.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      await createProjectFromTemplate(template, {
        projectName: projectName.trim() || template.name,
        aspectRatio,
        backgroundColor,
        textColor,
        accentColor,
        primaryText: lines[0] ?? 'breathecut',
        cuesText,
        fontFamily,
        fontSizePx,
        textTransformCase: textCase,
        textAnimationMode: textAnimMode,
        durationSec,
        enableAudioReactive,
        fitToAudioDuration,
        audioMedia: audioUpload,
        photoMedia: photoUploads,
      });
      setTemplateWizardTemplateId(null);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border-strong)] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--bc-border-subtle)] pb-4">
          <div>
            <div className="text-xs text-[var(--bc-text-muted)]">
              Configuración inicial editable · {template.category}
            </div>
            <h2 className="text-lg font-bold text-[var(--bc-text-primary)] mt-0.5">
              Personalizar plantilla: {template.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setTemplateWizardTemplateId(null)}
            className="w-9 h-9 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center text-[var(--bc-text-secondary)]"
            aria-label="Cerrar asistente"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--bc-text-secondary)]">Nombre del proyecto</span>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-[var(--bc-text-secondary)]">Relación de aspecto</span>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as ViralTemplateDefinition['aspectRatio'])}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
              >
                <option value="1:1">1:1 Cuadrado</option>
                <option value="9:16">9:16 Reels / Shorts</option>
                <option value="16:9">16:9 Horizontal</option>
                <option value="4:5">4:5 Feed</option>
                <option value="3:4">3:4 Retrato</option>
                <option value="21:9">21:9 Cine</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-[var(--bc-text-secondary)]">Duración base (s)</span>
              <input
                type="number"
                min={3}
                max={300}
                value={durationSec}
                onChange={(e) => setDurationSec(Math.max(3, Number(e.target.value) || 10))}
                className="w-full h-9 px-3 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)] tabular-nums"
              />
            </label>
          </div>
        </div>

        {/* Frases / Letras */}
        <label className="block space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[var(--bc-text-secondary)]">
              Frases o líneas de letra (una por renglón para cambios sincronizados)
            </span>
            <span className="text-[11px] text-[var(--bc-text-muted)]">
              {cuesText.split(/\n+/).filter((x) => x.trim()).length} bloques
            </span>
          </div>
          <textarea
            rows={4}
            value={cuesText}
            onChange={(e) => setCuesText(e.target.value)}
            placeholder="Escribe una frase por línea..."
            className="w-full p-3 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-sm text-[var(--bc-text-primary)] leading-relaxed"
          />
        </label>

        {/* Estilo y tipografía */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--bc-text-secondary)]">Color de fondo</span>
            <div className="flex items-center gap-2 h-9 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)]">
              <input
                type="color"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
              />
              <span className="font-mono text-[11px] text-[var(--bc-text-primary)]">{backgroundColor}</span>
            </div>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--bc-text-secondary)]">Color texto</span>
            <div className="flex items-center gap-2 h-9 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)]">
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
              />
              <span className="font-mono text-[11px] text-[var(--bc-text-primary)]">{textColor}</span>
            </div>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--bc-text-secondary)]">Acento / Visualizador</span>
            <div className="flex items-center gap-2 h-9 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)]">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
              />
              <span className="font-mono text-[11px] text-[var(--bc-text-primary)]">{accentColor}</span>
            </div>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--bc-text-secondary)]">Fuente</span>
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
              className="w-full h-9 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--bc-text-secondary)]">Animación de texto</span>
            <select
              value={textAnimMode}
              onChange={(e) => setTextAnimMode(e.target.value as TextAnimationMode)}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
            >
              {TEXT_ANIM_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--bc-text-secondary)]">Estilo de caja tipográfica</span>
            <select
              value={textCase}
              onChange={(e) => setTextCase(e.target.value as 'none' | 'lowercase' | 'uppercase')}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[var(--bc-text-primary)]"
            >
              <option value="none">Original tal cual</option>
              <option value="lowercase">todo en minúsculas</option>
              <option value="uppercase">TODO EN MAYÚSCULAS</option>
            </select>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--bc-text-secondary)]">Tamaño texto ({fontSizePx}px)</span>
            <input
              type="range"
              min={28}
              max={150}
              value={fontSizePx}
              onChange={(e) => setFontSizePx(Number(e.target.value))}
              className="w-full h-9 accent-[var(--bc-accent)]"
            />
          </label>
        </div>

        {/* Audio & Photos Uploads */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--bc-border-subtle)]">
          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--bc-text-secondary)] block">
              Música o voz (opcional)
            </span>
            <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-dashed border-[var(--bc-border-strong)] cursor-pointer hover:bg-[var(--bc-bg-hover)] text-xs">
              <span className="flex items-center gap-2 truncate text-[var(--bc-text-primary)]">
                <Music className="w-4 h-4 text-[var(--bc-accent)] shrink-0" />
                <span className="truncate">
                  {audioUpload ? audioUpload.file.name : 'Seleccionar pista de audio...'}
                </span>
              </span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => void handleAudioPick(e.target.files?.[0])}
              />
            </label>
            <div className="flex flex-col gap-1.5 text-xs text-[var(--bc-text-muted)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fitToAudioDuration}
                  onChange={(e) => setFitToAudioDuration(e.target.checked)}
                />
                <span>Ajustar duración del proyecto al audio subido</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableAudioReactive}
                  onChange={(e) => setEnableAudioReactive(e.target.checked)}
                />
                <span>Activar reacción automática al ritmo y frecuencias</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--bc-text-secondary)] block">
              Fotografías o imágenes de fondo (opcional)
            </span>
            <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-dashed border-[var(--bc-border-strong)] cursor-pointer hover:bg-[var(--bc-bg-hover)] text-xs">
              <span className="flex items-center gap-2 truncate text-[var(--bc-text-primary)]">
                <ImageIcon className="w-4 h-4 text-[var(--bc-accent)] shrink-0" />
                <span>
                  {photoUploads.length > 0
                    ? `${photoUploads.length} imagen(es) listas`
                    : 'Añadir fotos para montaje automático...'}
                </span>
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handlePhotosPick(e.target.files)}
              />
            </label>
            <p className="text-[11px] text-[var(--bc-text-muted)]">
              Todas las capas generadas (fondo, texto, audio, partículas y efectos) serán completamente editables al entrar al editor.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--bc-border-subtle)]">
          <button
            type="button"
            onClick={() => setTemplateWizardTemplateId(null)}
            className="h-9 px-4 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-xs font-medium text-[var(--bc-text-primary)]"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isCreating}
            onClick={() => void handleCreate()}
            className="h-9 px-5 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isCreating ? 'Creando proyecto...' : 'Crear proyecto editable'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
