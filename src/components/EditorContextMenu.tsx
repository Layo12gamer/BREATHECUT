import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ChevronRight,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Crop,
  Diamond,
  Group,
  Info,
  Layers,
  ListFilter,
  Maximize2,
  Move3d,
  Repeat2,
  RotateCcw,
  Scan,
  Sparkles,
  Trash2,
  Ungroup,
  X,
} from 'lucide-react';
import { create } from 'zustand';
import { formatShortDuration, formatTimecode, ticksToSeconds } from '../core/timeline/timebase';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { MaskShapeKind, MotionPresetId, TimelineItem } from '../types/timeline';

export interface ContextMenuState {
  isOpen: boolean;
  x: number;
  y: number;
  clipId: string | null;
  infoClipId: string | null;
  open: (x: number, y: number, clipId: string | null) => void;
  close: () => void;
  openFileInfo: (clipId: string) => void;
  closeFileInfo: () => void;
}

export const useContextMenuStore = create<ContextMenuState>((set) => ({
  isOpen: false,
  x: 0,
  y: 0,
  clipId: null,
  infoClipId: null,
  open: (x, y, clipId) => set({ isOpen: true, x, y, clipId }),
  close: () => set({ isOpen: false }),
  openFileInfo: (clipId) => set({ isOpen: false, infoClipId: clipId }),
  closeFileInfo: () => set({ infoClipId: null }),
}));

export function openEditorContextMenu(x: number, y: number, clipId: string | null) {
  useContextMenuStore.getState().open(x, y, clipId);
}

type SubmenuId = 'order' | 'align' | 'animation' | 'effects' | 'transitions' | 'mask' | 'corner-pin';

interface SubmenuOption {
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

const CLIP_TYPE_LABEL: Record<TimelineItem['type'], string> = {
  video: 'Vídeo',
  image: 'Imagen',
  audio: 'Audio',
  text: 'Texto',
  shape: 'Forma',
  chart: 'Gráfico',
  caption: 'Subtítulo',
  background: 'Fondo',
  visualizer: 'Visualizador',
  adjustment: 'Capa de ajuste',
  particle: 'Partículas',
  camera: 'Cámara 2D',
  composition: 'Composición',
  overlay: 'Superposición',
};

const QUICK_ANIMATIONS: ReadonlyArray<{ id: MotionPresetId; slot: 'in' | 'out' | 'loop'; label: string }> = [
  { id: 'fade', slot: 'in', label: 'Entrada: Fundido' },
  { id: 'zoom-in', slot: 'in', label: 'Entrada: Zoom In' },
  { id: 'slide', slot: 'in', label: 'Entrada: Deslizar' },
  { id: 'bounce', slot: 'in', label: 'Entrada: Rebote' },
  { id: 'pop', slot: 'in', label: 'Entrada: Pop' },
  { id: 'fade', slot: 'out', label: 'Salida: Fundido' },
  { id: 'zoom-out', slot: 'out', label: 'Salida: Zoom Out' },
  { id: 'pulse', slot: 'loop', label: 'Bucle: Pulso' },
  { id: 'float', slot: 'loop', label: 'Bucle: Flotar' },
];

const QUICK_EFFECTS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'brightness', label: 'Brillo' },
  { id: 'contrast', label: 'Contraste' },
  { id: 'saturation', label: 'Saturación' },
  { id: 'blur', label: 'Desenfoque gaussiano' },
  { id: 'vignette', label: 'Viñeta avanzada' },
  { id: 'glow', label: 'Resplandor (Glow)' },
  { id: 'drop-shadow', label: 'Sombra paralela' },
  { id: 'outline', label: 'Contorno (Outline)' },
  { id: 'chroma-key', label: 'Chroma Key' },
  { id: 'film-grain', label: 'Grano de película' },
  { id: 'grayscale', label: 'Blanco y negro' },
];

const QUICK_TRANSITIONS: ReadonlyArray<{ id: string; placement: 'in' | 'out'; label: string }> = [
  { id: 'cross-dissolve', placement: 'in', label: 'Entrada: Fundido suave' },
  { id: 'fade-black', placement: 'in', label: 'Entrada: Fundido a negro' },
  { id: 'slide-left', placement: 'in', label: 'Entrada: Deslizamiento' },
  { id: 'zoom-in', placement: 'in', label: 'Entrada: Zoom' },
  { id: 'blur-dissolve', placement: 'in', label: 'Entrada: Desenfoque' },
  { id: 'cross-dissolve', placement: 'out', label: 'Salida: Fundido suave' },
  { id: 'fade-black', placement: 'out', label: 'Salida: Fundido a negro' },
  { id: 'wipe-linear', placement: 'out', label: 'Salida: Barrido lineal' },
];

const MASK_OPTIONS: ReadonlyArray<{ kind: MaskShapeKind; label: string }> = [
  { kind: 'rect', label: 'Máscara rectangular' },
  { kind: 'circle', label: 'Máscara circular' },
  { kind: 'polygon', label: 'Máscara poligonal' },
  { kind: 'lasso', label: 'Máscara de lazo libre' },
];

const MENU_WIDTH = 258;
const SUBMENU_WIDTH = 228;
const VIEWPORT_MARGIN = 10;

export function EditorContextMenu() {
  const isOpen = useContextMenuStore((s) => s.isOpen);
  const x = useContextMenuStore((s) => s.x);
  const y = useContextMenuStore((s) => s.y);
  const clipId = useContextMenuStore((s) => s.clipId);
  const infoClipId = useContextMenuStore((s) => s.infoClipId);
  const close = useContextMenuStore((s) => s.close);
  const openFileInfo = useContextMenuStore((s) => s.openFileInfo);
  const closeFileInfo = useContextMenuStore((s) => s.closeFileInfo);

  const theme = usePreferencesStore((s) => s.preferences.theme);
  const accentPrimary = usePreferencesStore((s) => s.preferences.accentCustomPrimary);
  const isLight = theme === 'light' || theme === 'paper';

  const project = useEditorStore((s) => s.project);
  const activeTimeline = useEditorStore((s) => s.getActiveTimeline());
  const selectedClipIds = useEditorStore((s) => s.selectedClipIds);
  const clipboardClips = useEditorStore((s) => s.clipboardClips);
  const previewEditMode = useEditorStore((s) => s.previewEditMode);

  const copySelectedClips = useEditorStore((s) => s.copySelectedClips);
  const pasteClipsAtPlayhead = useEditorStore((s) => s.pasteClipsAtPlayhead);
  const duplicateSelectedClips = useEditorStore((s) => s.duplicateSelectedClips);
  const removeSelectedClips = useEditorStore((s) => s.removeSelectedClips);
  const createSectionFromSelection = useEditorStore((s) => s.createSectionFromSelection);
  const removeSectionById = useEditorStore((s) => s.removeSectionById);
  const convertSelectionToComposition = useEditorStore((s) => s.convertSelectionToComposition);
  const openNestedComposition = useEditorStore((s) => s.openNestedComposition);
  const setCreditsModalClipId = useEditorStore((s) => s.setCreditsModalClipId);
  const moveTrackOrder = useEditorStore((s) => s.moveTrackOrder);
  const updateClip = useEditorStore((s) => s.updateClip);
  const applyMotionPresetToClip = useEditorStore((s) => s.applyMotionPresetToClip);
  const applyEffectToClip = useEditorStore((s) => s.applyEffectToClip);
  const applyTransitionToClip = useEditorStore((s) => s.applyTransitionToClip);
  const addMaskToClip = useEditorStore((s) => s.addMaskToClip);
  const setActiveMaskIdForDraw = useEditorStore((s) => s.setActiveMaskIdForDraw);
  const setPreviewEditMode = useEditorStore((s) => s.setPreviewEditMode);
  const notify = useEditorStore((s) => s.notify);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [hoveredSubKey, setHoveredSubKey] = useState<string | null>(null);
  const [openSubmenu, setOpenSubmenu] = useState<SubmenuId | null>(null);
  const [submenuTop, setSubmenuTop] = useState(0);
  const [coords, setCoords] = useState<{ left: number; top: number }>({ left: x, top: y });

  const targetClip = useMemo(() => {
    if (!clipId) return null;
    return activeTimeline.items.find((i) => i.id === clipId) ?? null;
  }, [clipId, activeTimeline.items]);

  const infoClip = useMemo(() => {
    if (!infoClipId) return null;
    return activeTimeline.items.find((i) => i.id === infoClipId) ?? null;
  }, [infoClipId, activeTimeline.items]);

  const hasClip = Boolean(targetClip);
  const isVisualClip = Boolean(targetClip && targetClip.type !== 'audio');
  const canPaste = clipboardClips.length > 0;
  const canGroup = selectedClipIds.length >= 1;
  const canUngroup = Boolean(targetClip?.sectionId);

  useEffect(() => {
    if (!isOpen) {
      setHoveredKey(null);
      setHoveredSubKey(null);
      setOpenSubmenu(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        close();
      }
    };
    const onScrollOrResize = () => close();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('wheel', onScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('wheel', onScrollOrResize);
    };
  }, [isOpen, close]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const el = menuRef.current;
    const h = el?.offsetHeight ?? 520;
    const nextLeft = Math.max(
      VIEWPORT_MARGIN,
      Math.min(x, window.innerWidth - MENU_WIDTH - VIEWPORT_MARGIN)
    );
    const nextTop = Math.max(
      VIEWPORT_MARGIN,
      Math.min(y, window.innerHeight - h - VIEWPORT_MARGIN)
    );
    setCoords({ left: nextLeft, top: nextTop });
  }, [isOpen, x, y, hasClip]);

  const canvasW = project.settings.resolution.width || 1920;
  const canvasH = project.settings.resolution.height || 1080;

  const setLayerOrder = (mode: 'front' | 'forward' | 'backward' | 'back') => {
    if (!targetClip) return;
    const sameTrack = activeTimeline.items.filter((i) => i.trackId === targetClip.trackId);
    const orders = sameTrack.map((i) => i.layerOrder);
    const maxOrder = orders.length ? Math.max(...orders) : 0;
    const minOrder = orders.length ? Math.min(...orders) : 0;
    let nextOrder = targetClip.layerOrder;
    if (mode === 'front') nextOrder = maxOrder + 1;
    if (mode === 'forward') nextOrder = targetClip.layerOrder + 1;
    if (mode === 'backward') nextOrder = targetClip.layerOrder - 1;
    if (mode === 'back') nextOrder = minOrder - 1;
    updateClip(targetClip.id, { layerOrder: nextOrder }, 'Cambiar orden de capa');
    close();
  };

  const alignClip = (pos: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom' | 'center') => {
    if (!targetClip) return;
    const halfX = Math.round(canvasW * 0.25);
    const halfY = Math.round(canvasH * 0.25);
    const nextTransform = { ...targetClip.transform };
    if (pos === 'left') nextTransform.x = -halfX;
    if (pos === 'center-x') nextTransform.x = 0;
    if (pos === 'right') nextTransform.x = halfX;
    if (pos === 'top') nextTransform.y = -halfY;
    if (pos === 'center-y') nextTransform.y = 0;
    if (pos === 'bottom') nextTransform.y = halfY;
    if (pos === 'center') {
      nextTransform.x = 0;
      nextTransform.y = 0;
    }
    updateClip(targetClip.id, { transform: nextTransform }, 'Alinear elemento');
    close();
  };

  const submenuItems = useMemo<Record<SubmenuId, SubmenuOption[]>>(() => {
    const cornerPinActive = Boolean(targetClip?.transform.cornerPinEnabled);
    return {
      order: [
        { id: 'front', label: 'Traer al frente', disabled: !isVisualClip, onSelect: () => setLayerOrder('front') },
        { id: 'forward', label: 'Traer adelante', disabled: !isVisualClip, onSelect: () => setLayerOrder('forward') },
        { id: 'backward', label: 'Enviar atrás', disabled: !isVisualClip, onSelect: () => setLayerOrder('backward') },
        { id: 'back', label: 'Enviar al fondo', disabled: !isVisualClip, onSelect: () => setLayerOrder('back') },
        {
          id: 'track-up',
          label: 'Subir pista',
          dividerBefore: true,
          disabled: !targetClip,
          onSelect: () => {
            if (targetClip) moveTrackOrder(targetClip.trackId, 'up');
            close();
          },
        },
        {
          id: 'track-down',
          label: 'Bajar pista',
          disabled: !targetClip,
          onSelect: () => {
            if (targetClip) moveTrackOrder(targetClip.trackId, 'down');
            close();
          },
        },
      ],
      align: [
        { id: 'left', label: 'Izquierda', disabled: !isVisualClip, onSelect: () => alignClip('left') },
        { id: 'center-x', label: 'Centro horizontal', disabled: !isVisualClip, onSelect: () => alignClip('center-x') },
        { id: 'right', label: 'Derecha', disabled: !isVisualClip, onSelect: () => alignClip('right') },
        { id: 'top', label: 'Arriba', dividerBefore: true, disabled: !isVisualClip, onSelect: () => alignClip('top') },
        { id: 'center-y', label: 'Centro vertical', disabled: !isVisualClip, onSelect: () => alignClip('center-y') },
        { id: 'bottom', label: 'Abajo', disabled: !isVisualClip, onSelect: () => alignClip('bottom') },
        {
          id: 'center',
          label: 'Centrar en el lienzo',
          dividerBefore: true,
          disabled: !isVisualClip,
          onSelect: () => alignClip('center'),
        },
      ],
      animation: [
        ...QUICK_ANIMATIONS.map((a, idx) => ({
          id: `${a.slot}-${a.id}`,
          label: a.label,
          dividerBefore: idx === 5 || idx === 7,
          disabled: !isVisualClip,
          onSelect: () => {
            if (!targetClip) return;
            applyMotionPresetToClip(targetClip.id, a.slot, a.id);
            notify('info', 'Animación aplicada', a.label);
            close();
          },
        })),
        {
          id: 'clear-anim',
          label: 'Quitar animaciones',
          dividerBefore: true,
          disabled: !isVisualClip,
          onSelect: () => {
            if (!targetClip) return;
            updateClip(targetClip.id, { motionAnimations: undefined }, 'Quitar animaciones');
            close();
          },
        },
      ],
      effects: QUICK_EFFECTS.map((fx) => ({
        id: fx.id,
        label: fx.label,
        disabled: !isVisualClip,
        onSelect: () => {
          if (!targetClip) return;
          applyEffectToClip(targetClip.id, fx.id);
          close();
        },
      })),
      transitions: QUICK_TRANSITIONS.map((tr, idx) => ({
        id: `${tr.placement}-${tr.id}`,
        label: tr.label,
        dividerBefore: idx === 5,
        disabled: !isVisualClip,
        onSelect: () => {
          if (!targetClip) return;
          applyTransitionToClip(targetClip.id, tr.id, tr.placement, 0.7);
          close();
        },
      })),
      mask: [
        ...MASK_OPTIONS.map((m) => ({
          id: m.kind,
          label: m.label,
          disabled: !isVisualClip,
          onSelect: () => {
            if (!targetClip) return;
            const maskId = addMaskToClip(targetClip.id, m.kind);
            if (m.kind === 'lasso') {
              setActiveMaskIdForDraw(maskId);
              setPreviewEditMode('lasso-mask');
            }
            notify('info', 'Máscara añadida', m.label);
            close();
          },
        })),
        {
          id: 'draw-lasso',
          label: 'Dibujar lazo en el visor',
          dividerBefore: true,
          disabled: !isVisualClip,
          onSelect: () => {
            if (!targetClip) return;
            const maskId = addMaskToClip(targetClip.id, 'lasso');
            setActiveMaskIdForDraw(maskId);
            setPreviewEditMode('lasso-mask');
            close();
          },
        },
      ],
      'corner-pin': [
        {
          id: 'toggle-edit',
          label: previewEditMode === 'corner-pin' ? 'Salir de edición Corner Pin' : 'Editar esquinas en el visor',
          disabled: !isVisualClip,
          onSelect: () => {
            if (!targetClip) return;
            const turningOn = previewEditMode !== 'corner-pin';
            if (turningOn && !targetClip.transform.cornerPinEnabled) {
              updateClip(
                targetClip.id,
                {
                  transform: {
                    ...targetClip.transform,
                    cornerPinEnabled: true,
                    cornerPin: targetClip.transform.cornerPin ?? {
                      tl: [0, 0],
                      tr: [0, 0],
                      br: [0, 0],
                      bl: [0, 0],
                    },
                  },
                },
                'Activar Corner Pin'
              );
            }
            setPreviewEditMode(turningOn ? 'corner-pin' : 'transform');
            close();
          },
        },
        {
          id: 'toggle-enable',
          label: cornerPinActive ? 'Desactivar Corner Pin' : 'Activar Corner Pin',
          disabled: !isVisualClip,
          onSelect: () => {
            if (!targetClip) return;
            updateClip(
              targetClip.id,
              {
                transform: {
                  ...targetClip.transform,
                  cornerPinEnabled: !cornerPinActive,
                  cornerPin: targetClip.transform.cornerPin ?? {
                    tl: [0, 0],
                    tr: [0, 0],
                    br: [0, 0],
                    bl: [0, 0],
                  },
                },
              },
              cornerPinActive ? 'Desactivar Corner Pin' : 'Activar Corner Pin'
            );
            close();
          },
        },
        {
          id: 'reset-cp',
          label: 'Restablecer esquinas',
          dividerBefore: true,
          disabled: !isVisualClip || !cornerPinActive,
          onSelect: () => {
            if (!targetClip) return;
            updateClip(
              targetClip.id,
              {
                transform: {
                  ...targetClip.transform,
                  cornerPinEnabled: false,
                  cornerPin: undefined,
                },
              },
              'Restablecer Corner Pin'
            );
            if (previewEditMode === 'corner-pin') setPreviewEditMode('transform');
            close();
          },
        },
      ],
    };
  }, [
    targetClip,
    isVisualClip,
    previewEditMode,
    canvasW,
    canvasH,
    activeTimeline.items,
  ]);

  const submenuIcon = (id: string) => {
    switch (id) {
      case 'front':
        return <ArrowUpToLine className="w-3.5 h-3.5" />;
      case 'forward':
        return <ArrowUp className="w-3.5 h-3.5" />;
      case 'backward':
        return <ArrowDown className="w-3.5 h-3.5" />;
      case 'back':
        return <ArrowDownToLine className="w-3.5 h-3.5" />;
      case 'left':
        return <AlignStartVertical className="w-3.5 h-3.5" />;
      case 'center-x':
        return <AlignCenterVertical className="w-3.5 h-3.5" />;
      case 'right':
        return <AlignEndVertical className="w-3.5 h-3.5" />;
      case 'top':
        return <AlignStartHorizontal className="w-3.5 h-3.5" />;
      case 'center-y':
        return <AlignCenterHorizontal className="w-3.5 h-3.5" />;
      case 'bottom':
        return <AlignEndHorizontal className="w-3.5 h-3.5" />;
      case 'center':
        return <Maximize2 className="w-3.5 h-3.5" />;
      case 'reset-cp':
        return <RotateCcw className="w-3.5 h-3.5" />;
      default:
        return null;
    }
  };

  const openSubmenuOnHover = (id: SubmenuId, el: HTMLElement) => {
    const parentRect = menuRef.current?.getBoundingClientRect();
    const rowRect = el.getBoundingClientRect();
    if (parentRect) {
      setSubmenuTop(Math.max(0, rowRect.top - parentRect.top - 6));
    }
    setOpenSubmenu(id);
  };

  const flipSubmenuLeft = coords.left + MENU_WIDTH + SUBMENU_WIDTH + 16 > window.innerWidth;

  const surfaceCls = isLight
    ? 'bg-[var(--bc-bg-panel)]/95 border-[var(--bc-border-strong)] text-[var(--bc-text-primary)] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]'
    : 'bg-[var(--bc-bg-panel)]/95 border-[var(--bc-border-strong)] text-[var(--bc-text-primary)] shadow-[0_24px_60px_-10px_rgba(0,0,0,0.8),var(--bc-inner-highlight)]';

  const dividerCls = isLight ? 'bg-[var(--bc-border)]' : 'bg-[var(--bc-border)]';

  const rowCls = (key: string, disabled?: boolean) => {
    if (disabled) {
      return isLight
        ? 'text-slate-400 cursor-not-allowed'
        : 'text-[var(--bc-text-muted)]/50 cursor-not-allowed';
    }
    const active = hoveredKey === key || openSubmenu === key;
    if (active) {
      return 'text-[var(--bc-accent-contrast)] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.45)]';
    }
    return isLight ? 'text-[var(--bc-text-primary)] hover:bg-[var(--bc-accent-soft)]' : 'text-[var(--bc-text-primary)]';
  };

  const rowActiveStyle = (key: string, disabled?: boolean) => {
    if (disabled) return undefined;
    const active = hoveredKey === key || openSubmenu === key;
    return active ? { background: 'var(--bc-accent-fill)' } : undefined;
  };

  const iconCls = (key: string, disabled?: boolean, accent?: boolean) => {
    if (disabled) return isLight ? 'text-slate-300' : 'text-[var(--bc-text-muted)]/45';
    const active = hoveredKey === key || openSubmenu === key;
    if (active) return 'text-[var(--bc-accent-contrast)]';
    if (accent) return 'text-[var(--bc-accent-text)]';
    return 'text-[var(--bc-text-secondary)]';
  };

  const shortcutCls = (key: string, disabled?: boolean) => {
    if (disabled) return isLight ? 'text-slate-300' : 'text-[var(--bc-text-muted)]/40';
    const active = hoveredKey === key || openSubmenu === key;
    if (active) return 'opacity-90 text-[var(--bc-accent-contrast)]';
    return 'text-[var(--bc-text-muted)]';
  };

  const renderRow = (opts: {
    keyId: string;
    label: string;
    icon: React.ReactNode;
    shortcut?: string;
    submenu?: SubmenuId;
    disabled?: boolean;
    accent?: boolean;
    onClick?: () => void;
  }) => {
    const { keyId, label, icon, shortcut, submenu, disabled, accent, onClick } = opts;
    return (
      <button
        key={keyId}
        type="button"
        disabled={disabled}
        onMouseEnter={(e) => {
          if (disabled) {
            setHoveredKey(null);
            setOpenSubmenu(null);
            return;
          }
          setHoveredKey(keyId);
          if (submenu) openSubmenuOnHover(submenu, e.currentTarget);
          else setOpenSubmenu(null);
        }}
        onClick={() => {
          if (disabled) return;
          if (submenu) return;
          onClick?.();
        }}
        style={rowActiveStyle(keyId, disabled)}
        className={`w-full h-[32px] px-2.5 rounded-[var(--bc-radius-btn,8px)] flex items-center gap-2.5 text-[12.5px] font-medium text-left transition-all ${rowCls(
          keyId,
          disabled
        )}`}
      >
        <span className={`w-4 h-4 shrink-0 flex items-center justify-center ${iconCls(keyId, disabled, accent)}`}>
          {icon}
        </span>
        <span className="flex-1 truncate">{label}</span>
        {shortcut && (
          <span className={`text-[11.5px] font-normal tracking-tight shrink-0 ${shortcutCls(keyId, disabled)}`}>
            {shortcut}
          </span>
        )}
        {submenu && (
          <ChevronRight
            className={`w-3.5 h-3.5 shrink-0 ${
              disabled
                ? 'text-[var(--bc-text-muted)]/40'
                : hoveredKey === keyId || openSubmenu === keyId
                  ? 'text-[var(--bc-accent-contrast)]'
                  : 'text-[var(--bc-text-muted)]'
            }`}
          />
        )}
      </button>
    );
  };

  const infoMedia = useMemo(() => {
    if (!infoClip?.sourceMediaId) return null;
    return project.media.find((m) => m.id === infoClip.sourceMediaId) ?? null;
  }, [infoClip, project.media]);

  const infoTrack = useMemo(() => {
    if (!infoClip) return null;
    return activeTimeline.tracks.find((t) => t.id === infoClip.trackId) ?? null;
  }, [infoClip, activeTimeline.tracks]);

  return (
    <>
      {isOpen && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Menú contextual"
          onContextMenu={(e) => e.preventDefault()}
          style={{ left: coords.left, top: coords.top, width: MENU_WIDTH }}
          className={`fixed z-[90] rounded-[14px] border backdrop-blur-xl py-1.5 px-1.5 select-none ${surfaceCls}`}
        >
          {/* Group 1: Clipboard & Delete */}
          {renderRow({
            keyId: 'copy',
            label: 'Copiar',
            shortcut: 'Ctrl + C',
            icon: <Copy className="w-[15px] h-[15px]" />,
            disabled: !hasClip,
            onClick: () => {
              copySelectedClips();
              close();
            },
          })}
          {renderRow({
            keyId: 'paste',
            label: 'Pegar',
            shortcut: 'Ctrl + V',
            icon: <ClipboardPaste className="w-[15px] h-[15px]" />,
            disabled: !canPaste,
            onClick: () => {
              pasteClipsAtPlayhead();
              close();
            },
          })}
          {renderRow({
            keyId: 'duplicate',
            label: 'Duplicar',
            shortcut: 'Ctrl + D',
            icon: <CopyPlus className="w-[15px] h-[15px]" />,
            disabled: !hasClip,
            onClick: () => {
              duplicateSelectedClips();
              close();
            },
          })}
          {renderRow({
            keyId: 'delete',
            label: 'Eliminar',
            shortcut: 'Del',
            icon: <Trash2 className="w-[15px] h-[15px]" />,
            disabled: !hasClip,
            onClick: () => {
              removeSelectedClips();
              close();
            },
          })}

          <div className={`my-1.5 mx-1.5 h-px ${dividerCls}`} />

          {/* Group 2: Grouping */}
          {renderRow({
            keyId: 'group',
            label: 'Agrupar',
            shortcut: 'Ctrl + G',
            icon: <Group className="w-[15px] h-[15px]" />,
            disabled: !canGroup,
            onClick: () => {
              createSectionFromSelection(
                `Grupo ${(activeTimeline.sections?.length ?? 0) + 1}`,
                accentPrimary || '#2563EB'
              );
              close();
            },
          })}
          {renderRow({
            keyId: 'convert-comp',
            label: 'Convertir en composición',
            icon: <Layers className="w-[15px] h-[15px]" />,
            accent: true,
            disabled: !canGroup,
            onClick: () => {
              convertSelectionToComposition();
              close();
            },
          })}
          {targetClip?.type === 'composition' &&
            renderRow({
              keyId: 'open-comp',
              label: targetClip.creditsConfig ? 'Editar en Credits Designer' : 'Editar composición internamente',
              icon: <Sparkles className="w-[15px] h-[15px]" />,
              accent: true,
              onClick: () => {
                if (targetClip.creditsConfig) {
                  setCreditsModalClipId(targetClip.id);
                } else {
                  openNestedComposition(targetClip.nestedTimelineId);
                }
                close();
              },
            })}
          {renderRow({
            keyId: 'ungroup',
            label: 'Desagrupar',
            shortcut: 'Ctrl + Shift + G',
            icon: <Ungroup className="w-[15px] h-[15px]" />,
            accent: true,
            disabled: !canUngroup,
            onClick: () => {
              if (targetClip?.sectionId) removeSectionById(targetClip.sectionId);
              close();
            },
          })}

          <div className={`my-1.5 mx-1.5 h-px ${dividerCls}`} />

          {/* Group 3: Order & Align */}
          {renderRow({
            keyId: 'order',
            label: 'Ordenar',
            icon: <ListFilter className="w-[15px] h-[15px]" />,
            submenu: 'order',
            disabled: !hasClip,
          })}
          {renderRow({
            keyId: 'align',
            label: 'Alinear',
            icon: <Layers className="w-[15px] h-[15px]" />,
            submenu: 'align',
            disabled: !isVisualClip,
          })}

          <div className={`my-1.5 mx-1.5 h-px ${dividerCls}`} />

          {/* Group 4: Animation, Effects, Transitions */}
          {renderRow({
            keyId: 'animation',
            label: 'Animación',
            icon: <Diamond className="w-[15px] h-[15px] fill-current" />,
            accent: true,
            submenu: 'animation',
            disabled: !isVisualClip,
          })}
          {renderRow({
            keyId: 'effects',
            label: 'Efectos',
            icon: <Sparkles className="w-[15px] h-[15px]" />,
            accent: true,
            submenu: 'effects',
            disabled: !isVisualClip,
          })}
          {renderRow({
            keyId: 'transitions',
            label: 'Transiciones',
            icon: <Repeat2 className="w-[15px] h-[15px]" />,
            submenu: 'transitions',
            disabled: !isVisualClip,
          })}

          <div className={`my-1.5 mx-1.5 h-px ${dividerCls}`} />

          {/* Group 5: Crop, Mask, Corner Pin */}
          {renderRow({
            keyId: 'crop',
            label: 'Recortar',
            shortcut: 'Ctrl + K',
            icon: <Crop className="w-[15px] h-[15px]" />,
            disabled: !isVisualClip,
            onClick: () => {
              setPreviewEditMode(previewEditMode === 'crop' ? 'transform' : 'crop');
              notify(
                'info',
                previewEditMode === 'crop' ? 'Modo transformar' : 'Modo recorte activo',
                previewEditMode === 'crop'
                  ? 'Arrastra para mover o redimensionar el clip.'
                  : 'Ajusta el borde del recorte directamente en el visor.'
              );
              close();
            },
          })}
          {renderRow({
            keyId: 'mask',
            label: 'Máscara',
            icon: <Scan className="w-[15px] h-[15px]" />,
            accent: true,
            submenu: 'mask',
            disabled: !isVisualClip,
          })}
          {renderRow({
            keyId: 'corner-pin',
            label: 'Corner Pin',
            icon: <Move3d className="w-[15px] h-[15px]" />,
            submenu: 'corner-pin',
            disabled: !isVisualClip,
          })}

          <div className={`my-1.5 mx-1.5 h-px ${dividerCls}`} />

          {/* Group 6: File info */}
          {renderRow({
            keyId: 'info',
            label: 'Información del archivo',
            icon: <Info className="w-[15px] h-[15px]" />,
            disabled: !hasClip,
            onClick: () => {
              if (targetClip) openFileInfo(targetClip.id);
            },
          })}

          {/* Floating submenu */}
          {openSubmenu && (
            <div
              role="menu"
              onMouseLeave={() => setHoveredSubKey(null)}
              style={{
                width: SUBMENU_WIDTH,
                top: Math.min(submenuTop, Math.max(0, 420 - submenuItems[openSubmenu].length * 32)),
                ...(flipSubmenuLeft ? { right: MENU_WIDTH - 2 } : { left: MENU_WIDTH - 2 }),
              }}
              className={`absolute rounded-[12px] border backdrop-blur-xl py-1.5 px-1.5 ${surfaceCls}`}
            >
              {submenuItems[openSubmenu].map((opt) => {
                const subHovered = !opt.disabled && hoveredSubKey === opt.id;
                return (
                  <div key={opt.id}>
                    {opt.dividerBefore && <div className={`my-1.5 mx-1.5 h-px ${dividerCls}`} />}
                    <button
                      type="button"
                      disabled={opt.disabled}
                      onMouseEnter={() => setHoveredSubKey(opt.disabled ? null : opt.id)}
                      onClick={opt.onSelect}
                      style={
                        subHovered
                          ? { background: 'var(--bc-accent-fill)', color: 'var(--bc-accent-contrast)' }
                          : undefined
                      }
                      className={`w-full h-[30px] px-2.5 rounded-[var(--bc-radius-btn,7px)] flex items-center gap-2 text-[12px] font-medium text-left transition-colors ${
                        opt.disabled
                          ? 'text-[var(--bc-text-muted)]/45 cursor-not-allowed'
                          : subHovered
                            ? ''
                            : 'text-[var(--bc-text-primary)]'
                      }`}
                    >
                      {submenuIcon(opt.id) && (
                        <span className="w-3.5 h-3.5 shrink-0 flex items-center justify-center opacity-85">
                          {submenuIcon(opt.id)}
                        </span>
                      )}
                      <span className="flex-1 truncate">{opt.label}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Real File Info Modal */}
      {infoClip && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={closeFileInfo}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-2xl border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] text-[var(--bc-text-primary)] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <p
                  style={{ color: 'var(--bc-accent-text)' }}
                  className="text-[11px] uppercase tracking-wider font-semibold"
                >
                  Información del archivo
                </p>
                <h3 className="text-[16px] font-semibold truncate mt-0.5">{infoClip.name}</h3>
              </div>
              <button
                type="button"
                onClick={closeFileInfo}
                className="p-1.5 rounded-lg transition-colors text-[var(--bc-text-muted)] hover:bg-[var(--bc-bg-hover)] hover:text-[var(--bc-text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[var(--bc-border)] divide-y divide-[var(--bc-border-subtle)] text-[12px]">
              {[
                ['Tipo', CLIP_TYPE_LABEL[infoClip.type]],
                ['Pista', infoTrack?.name ?? '—'],
                ['Inicio en línea de tiempo', formatTimecode(infoClip.startTicks, project.settings.frameRate)],
                ['Duración', `${formatShortDuration(infoClip.durationTicks)} (${ticksToSeconds(infoClip.durationTicks).toFixed(2)} s)`],
                [
                  'Resolución',
                  infoMedia?.width && infoMedia?.height
                    ? `${infoMedia.width} × ${infoMedia.height} px`
                    : `${canvasW} × ${canvasH} px (lienzo)`,
                ],
                [
                  'Fotogramas por segundo',
                  infoMedia?.frameRate
                    ? `${(infoMedia.frameRate.numerator / infoMedia.frameRate.denominator).toFixed(2)} fps`
                    : `${(project.settings.frameRate.numerator / project.settings.frameRate.denominator).toFixed(2)} fps`,
                ],
                ['Códec de vídeo', infoMedia?.videoInfo?.codec ?? '—'],
                ['Audio', infoMedia?.audioInfo ? `${infoMedia.audioInfo.codec ?? 'Sí'} · ${infoMedia.audioInfo.sampleRate ?? 48000} Hz` : '—'],
                ['Tamaño del archivo', infoMedia ? formatBytes(infoMedia.fileSizeBytes) : 'Capa nativa del proyecto'],
                [
                  'Efectos / Máscaras / Transiciones',
                  `${infoClip.effects.length} / ${infoClip.masks?.length ?? 0} / ${infoClip.transitions.length}`,
                ],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 px-3.5 py-2">
                  <span className="text-[var(--bc-text-muted)]">{label}</span>
                  <span className="font-medium text-right truncate max-w-[230px]">{value}</span>
                </div>
              ))}
              {infoMedia?.originalPath && (
                <div className="px-3.5 py-2.5 space-y-1">
                  <span className="block text-[var(--bc-text-muted)]">Ruta de origen</span>
                  <span className="block font-mono text-[11px] break-all opacity-90">{infoMedia.originalPath}</span>
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={closeFileInfo}
                style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                className="px-4 py-1.5 rounded-lg text-[12.5px] font-semibold hover:brightness-110 transition-all"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
