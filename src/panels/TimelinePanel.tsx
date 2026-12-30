import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  FolderPlus,
  Layers,
  Lock,
  Magnet,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Rows3,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { openEditorContextMenu } from '../components/EditorContextMenu';
import { HelpButton } from '../components/help/InteractiveHelp';
import {
  AUDIO_CATEGORIES,
  DEFAULT_TRACK_COLOR,
  TRACK_COLORS,
  TRACK_KIND_LABELS,
} from '../core/project/defaults';
import { computeTimelineDurationTicks } from '../core/timeline/operations';
import {
  formatRulerTick,
  formatShortDuration,
  secondsToTicks,
  ticksToSeconds,
} from '../core/timeline/timebase';
import { useEditorStore, type TimelineMode } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { TimelineItem, TimelineTrack, TrackKind } from '../types/timeline';

const HEADER_WIDTH = 208;
const RULER_HEIGHT = 28;
const SECTION_LANE_HEIGHT = 22;
const MIN_TIMELINE_SECONDS = 30;

function pickTickIntervalSeconds(pixelsPerSecond: number): { major: number; minor: number } {
  if (pixelsPerSecond >= 200) return { major: 1, minor: 0.25 };
  if (pixelsPerSecond >= 110) return { major: 2, minor: 0.5 };
  if (pixelsPerSecond >= 55) return { major: 5, minor: 1 };
  if (pixelsPerSecond >= 28) return { major: 10, minor: 2 };
  return { major: 15, minor: 5 };
}

interface ActiveDrag {
  mode: 'move' | 'trim-left' | 'trim-right';
  clipId: string;
  startClientX: number;
  origStartTicks: number;
  origEndTicks: number;
  origTrackId: string;
}

interface DropIndicatorState {
  trackId: string;
  x: number;
  valid: boolean;
  reason?: string;
}

interface ClipDropHintState {
  clipId: string;
  kind: 'effect' | 'transition-in' | 'transition-out';
}

function AudioWaveformBars({ peaks, color }: { peaks: ReadonlyArray<number>; color: string }) {
  if (peaks.length === 0) return null;
  const barWidth = 100 / peaks.length;
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {peaks.map((p, idx) => {
        const h = Math.max(2, p * 28);
        const y = (32 - h) / 2;
        return (
          <rect
            key={idx}
            x={idx * barWidth}
            y={y}
            width={Math.max(0.25, barWidth * 0.72)}
            height={h}
            fill={color}
          />
        );
      })}
    </svg>
  );
}

function getUniqueClipKeyframeGroups(clip: TimelineItem): Array<{
  timeTicks: number;
  entries: Array<{ property: string; id: string }>;
}> {
  const map = new Map<number, Array<{ property: string; id: string }>>();
  for (const track of clip.animations) {
    for (const kf of track.keyframes) {
      const bucket = Math.round(kf.timeTicks / 10) * 10;
      const list = map.get(bucket) ?? [];
      list.push({ property: track.property, id: kf.id });
      map.set(bucket, list);
    }
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([timeTicks, entries]) => ({ timeTicks, entries }));
}

export function TimelinePanel() {
  const project = useEditorStore((s) => s.project);
  const activeTimeline = useEditorStore((s) => s.getActiveTimeline());
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const selectedClipIds = useEditorStore((s) => s.selectedClipIds);
  const clipboardClips = useEditorStore((s) => s.clipboardClips);
  const waveforms = useEditorStore((s) => s.waveforms);
  const timelineHeightPx = useEditorStore((s) => s.timelineHeightPx);
  const timelineMode = useEditorStore((s) => s.timelineMode);
  const timelineTrackScale = useEditorStore((s) => s.timelineTrackScale);

  const autoScrollEnabled = usePreferencesStore((s) => s.preferences.autoScrollDuringPlayback);
  const showWaveforms = usePreferencesStore((s) => s.preferences.showAudioWaveforms);
  const showTrackColors = usePreferencesStore((s) => s.preferences.showTrackColors);

  const selectClip = useEditorStore((s) => s.selectClip);
  const clearClipSelection = useEditorStore((s) => s.clearClipSelection);
  const setPlayheadTicks = useEditorStore((s) => s.setPlayheadTicks);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const addTrack = useEditorStore((s) => s.addTrack);
  const removeTrack = useEditorStore((s) => s.removeTrack);
  const moveTrackOrder = useEditorStore((s) => s.moveTrackOrder);
  const updateTrack = useEditorStore((s) => s.updateTrack);
  const addMediaToTimeline = useEditorStore((s) => s.addMediaToTimeline);
  const addBackgroundLayer = useEditorStore((s) => s.addBackgroundLayer);
  const addTextLayer = useEditorStore((s) => s.addTextLayer);
  const addShapeLayer = useEditorStore((s) => s.addShapeLayer);
  const addVisualizerLayer = useEditorStore((s) => s.addVisualizerLayer);
  const addAdjustmentLayer = useEditorStore((s) => s.addAdjustmentLayer);
  const addParticleLayer = useEditorStore((s) => s.addParticleLayer);
  const addCameraLayer = useEditorStore((s) => s.addCameraLayer);
  const removeSelectedClips = useEditorStore((s) => s.removeSelectedClips);
  const splitClipAtPlayhead = useEditorStore((s) => s.splitClipAtPlayhead);
  const copySelectedClips = useEditorStore((s) => s.copySelectedClips);
  const pasteClipsAtPlayhead = useEditorStore((s) => s.pasteClipsAtPlayhead);
  const duplicateSelectedClips = useEditorStore((s) => s.duplicateSelectedClips);
  const createSectionFromSelection = useEditorStore((s) => s.createSectionFromSelection);
  const duplicateSectionById = useEditorStore((s) => s.duplicateSectionById);
  const removeSectionById = useEditorStore((s) => s.removeSectionById);
  const applyEffectToClip = useEditorStore((s) => s.applyEffectToClip);
  const applyTransitionToClip = useEditorStore((s) => s.applyTransitionToClip);
  const updateClipKeyframe = useEditorStore((s) => s.updateClipKeyframe);
  const setTimelineZoom = useEditorStore((s) => s.setTimelineZoom);
  const setTimelineMode = useEditorStore((s) => s.setTimelineMode);
  const setTimelineTrackScale = useEditorStore((s) => s.setTimelineTrackScale);
  const fitTimelineHeightToContent = useEditorStore((s) => s.fitTimelineHeightToContent);
  const toggleSnapping = useEditorStore((s) => s.toggleSnapping);
  const beginTimelineGesture = useEditorStore((s) => s.beginTimelineGesture);
  const previewMoveClip = useEditorStore((s) => s.previewMoveClip);
  const previewTrimClipLeft = useEditorStore((s) => s.previewTrimClipLeft);
  const previewTrimClipRight = useEditorStore((s) => s.previewTrimClipRight);
  const commitTimelineGesture = useEditorStore((s) => s.commitTimelineGesture);
  const openNestedComposition = useEditorStore((s) => s.openNestedComposition);
  const setCreditsModalClipId = useEditorStore((s) => s.setCreditsModalClipId);
  const setEndSequenceModalClipId = useEditorStore((s) => s.setEndSequenceModalClipId);
  const addMarker = useEditorStore((s) => s.addMarker);
  const removeMarker = useEditorStore((s) => s.removeMarker);
  const jumpToBeatMarker = useEditorStore((s) => s.jumpToBeatMarker);
  const generateBeatMarkersFromAudio = useEditorStore((s) => s.generateBeatMarkersFromAudio);
  const notify = useEditorStore((s) => s.notify);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lanesRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);

  const [dropIndicator, setDropIndicator] = useState<DropIndicatorState | null>(null);
  const [clipDropHint, setClipDropHint] = useState<ClipDropHintState | null>(null);
  const [newTrackKind, setNewTrackKind] = useState<TrackKind>('video');
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editingTrackName, setEditingTrackName] = useState('');
  const [sectionPromptOpen, setSectionPromptOpen] = useState(false);
  const [sectionName, setSectionName] = useState('Sección');
  const [sectionColor, setSectionColor] = useState('#3B82F6');

  const pxPerSec = activeTimeline.zoomPixelsPerSecond;
  const sections = activeTimeline.sections ?? [];
  const markers = activeTimeline.markers ?? [];
  const mediaMap = useMemo(() => new Map(project.media.map((m) => [m.id, m])), [project.media]);
  const firstAudioMedia = useMemo(
    () => project.media.find((m) => m.type === 'audio' || m.type === 'video') ?? null,
    [project.media]
  );

  const sortedTracks = useMemo(
    () => [...activeTimeline.tracks].sort((a, b) => a.order - b.order),
    [activeTimeline.tracks]
  );

  const visibleTracks = useMemo(() => {
    const collapsedParents = new Set(sortedTracks.filter((t) => t.collapsed).map((t) => t.id));
    return sortedTracks.filter((t) => !t.parentTrackId || !collapsedParents.has(t.parentTrackId));
  }, [sortedTracks]);

  const scaledHeight = (track: TimelineTrack) =>
    Math.max(32, Math.round(track.heightPx * timelineTrackScale));

  const contentDurationTicks = useMemo(
    () => computeTimelineDurationTicks(activeTimeline),
    [activeTimeline]
  );

  const totalSeconds = Math.max(
    MIN_TIMELINE_SECONDS,
    Math.ceil(ticksToSeconds(contentDurationTicks)) + 15
  );
  const totalWidthPx = Math.round(totalSeconds * pxPerSec);
  const playheadX = ticksToSeconds(playheadTicks) * pxPerSec;

  const { major, minor } = pickTickIntervalSeconds(pxPerSec);
  const showFrameLabels = pxPerSec >= 220;

  const rulerTicks = useMemo(() => {
    const marks: Array<{ sec: number; isMajor: boolean }> = [];
    for (let s = 0; s <= totalSeconds; s += minor) {
      const isMajor = Math.abs(s / major - Math.round(s / major)) < 0.001;
      marks.push({ sec: s, isMajor });
    }
    return marks;
  }, [totalSeconds, major, minor]);

  useEffect(() => {
    if (!isPlaying || !autoScrollEnabled) return;
    const el = scrollRef.current;
    if (!el) return;
    const rightEdge = el.scrollLeft + el.clientWidth;
    if (playheadX > rightEdge - 48) {
      el.scrollLeft = playheadX - 80;
    } else if (playheadX < el.scrollLeft) {
      el.scrollLeft = Math.max(0, playheadX - 40);
    }
  }, [isPlaying, autoScrollEnabled, playheadX]);

  const scrubFromClientX = (clientX: number) => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;
    const rect = scrollEl.getBoundingClientRect();
    const x = Math.max(0, clientX - rect.left + scrollEl.scrollLeft);
    setIsPlaying(false);
    setPlayheadTicks(secondsToTicks(x / pxPerSec), activeTimeline.snappingEnabled);
  };

  const fitHorizontalZoom = () => {
    const el = scrollRef.current;
    const visibleW = el ? el.clientWidth - 36 : 800;
    const durSec = Math.max(6, ticksToSeconds(contentDurationTicks) + 2);
    const nextZoom = Math.max(12, Math.min(360, Math.round(visibleW / durSec)));
    setTimelineZoom(nextZoom);
    if (el) el.scrollLeft = 0;
  };

  const handleTimelineWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 18 : -18;
    setTimelineZoom(pxPerSec + step);
  };

  const findTrackIdAtClientY = (clientY: number): string | null => {
    const container = lanesRef.current;
    if (!container) return null;
    const rect = container.getBoundingClientRect();
    let offset = clientY - rect.top;
    for (const track of visibleTracks) {
      const h = scaledHeight(track);
      if (offset >= 0 && offset < h) return track.id;
      offset -= h;
    }
    return null;
  };

  const handleClipPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    clip: TimelineItem,
    mode: ActiveDrag['mode']
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    if (mode === 'move') selectClip(clip.id, additive);
    else selectClip(clip.id, false);
    if (clip.locked) return;

    dragRef.current = {
      mode,
      clipId: clip.id,
      startClientX: e.clientX,
      origStartTicks: clip.startTicks,
      origEndTicks: clip.startTicks + clip.durationTicks,
      origTrackId: clip.trackId,
    };
    beginTimelineGesture();

    const onMove = (moveEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const deltaPx = moveEvent.clientX - drag.startClientX;
      const deltaTicks = secondsToTicks(Math.abs(deltaPx) / pxPerSec) * (deltaPx < 0 ? -1 : 1);

      if (drag.mode === 'move') {
        const nextStart = Math.max(0, drag.origStartTicks + deltaTicks);
        const hoveredTrackId = findTrackIdAtClientY(moveEvent.clientY) ?? drag.origTrackId;
        previewMoveClip(drag.clipId, hoveredTrackId, nextStart);
      } else if (drag.mode === 'trim-left') {
        previewTrimClipLeft(drag.clipId, drag.origStartTicks + deltaTicks);
      } else {
        previewTrimClipRight(drag.clipId, drag.origEndTicks + deltaTicks);
      }
    };

    const onUp = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (drag) {
        commitTimelineGesture(drag.mode === 'move' ? 'Mover clip' : 'Recortar clip');
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleKeyframeDiamondPointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    clip: TimelineItem,
    group: { timeTicks: number; entries: Array<{ property: string; id: string }> }
  ) => {
    e.stopPropagation();
    selectClip(clip.id, false);
    setPlayheadTicks(clip.startTicks + group.timeTicks, false);
    if (clip.locked) return;

    const startClientX = e.clientX;
    const origTimeTicks = group.timeTicks;
    let moved = false;

    const onMove = (moveEvent: PointerEvent) => {
      const deltaPx = moveEvent.clientX - startClientX;
      if (Math.abs(deltaPx) > 2) moved = true;
      if (!moved) return;
      const deltaTicks = secondsToTicks(Math.abs(deltaPx) / pxPerSec) * (deltaPx < 0 ? -1 : 1);
      const nextTime = Math.max(0, Math.min(clip.durationTicks, origTimeTicks + deltaTicks));
      for (const entry of group.entries) {
        updateClipKeyframe(clip.id, entry.property, entry.id, { timeTicks: nextTime });
      }
      setPlayheadTicks(clip.startTicks + nextTime, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTrackResizeStart = (e: ReactPointerEvent<HTMLDivElement>, track: TimelineTrack) => {
    e.stopPropagation();
    const startY = e.clientY;
    const startHeight = track.heightPx;
    const onMove = (moveEvent: PointerEvent) => {
      const next = Math.max(
        40,
        Math.min(160, Math.round(startHeight + (moveEvent.clientY - startY) / Math.max(0.5, timelineTrackScale)))
      );
      updateTrack(track.id, { heightPx: next });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const isTrackDropValid = (track: TimelineTrack, e: DragEvent): { valid: boolean; reason?: string } => {
    if (track.locked) return { valid: false, reason: 'Pista bloqueada' };
    if (e.dataTransfer.types.includes('application/x-breathecut-media-id')) {
      return { valid: true };
    }
    return { valid: true };
  };

  const handleTrackDragOver = (e: DragEvent<HTMLDivElement>, track: TimelineTrack) => {
    e.preventDefault();
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;
    const rect = scrollEl.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left + scrollEl.scrollLeft);
    const validity = isTrackDropValid(track, e);
    setDropIndicator({ trackId: track.id, x, ...validity });
  };

  const handleTrackDrop = (e: DragEvent<HTMLDivElement>, track: TimelineTrack) => {
    e.preventDefault();
    const scrollEl = scrollRef.current;
    const x = scrollEl ? Math.max(0, e.clientX - scrollEl.getBoundingClientRect().left + scrollEl.scrollLeft) : 0;
    setDropIndicator(null);

    if (track.locked) {
      notify('warning', 'Pista bloqueada', 'Desbloquea la pista antes de soltar elementos.');
      return;
    }

    const mediaId = e.dataTransfer.getData('application/x-breathecut-media-id');
    if (mediaId) {
      const media = mediaMap.get(mediaId);
      if (media && track.kind === 'audio' && media.type !== 'audio') {
        notify('warning', 'Pista incompatible', 'Solo puedes soltar archivos de audio en una pista de audio.');
        return;
      }
      addMediaToTimeline(mediaId, track.id, secondsToTicks(x / pxPerSec));
    }
  };

  const handleClipDragOver = (e: DragEvent<HTMLDivElement>, clip: TimelineItem) => {
    const isEffect = e.dataTransfer.types.includes('application/x-breathecut-effect-id');
    const isTransition = e.dataTransfer.types.includes('application/x-breathecut-transition-id');
    if (!isEffect && !isTransition) return;

    e.preventDefault();
    e.stopPropagation();

    if (isTransition) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      setClipDropHint({ clipId: clip.id, kind: relX < 0.5 ? 'transition-in' : 'transition-out' });
    } else {
      setClipDropHint({ clipId: clip.id, kind: 'effect' });
    }
  };

  const handleClipDrop = (e: DragEvent<HTMLDivElement>, clip: TimelineItem) => {
    const effectId = e.dataTransfer.getData('application/x-breathecut-effect-id');
    const transitionId = e.dataTransfer.getData('application/x-breathecut-transition-id');
    setClipDropHint(null);

    if (transitionId) {
      e.preventDefault();
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      const placement: 'in' | 'out' = (e.clientX - rect.left) / Math.max(1, rect.width) < 0.5 ? 'in' : 'out';
      applyTransitionToClip(clip.id, transitionId, placement);
      notify(
        'info',
        'Transición añadida',
        `Se aplicó en la ${placement === 'in' ? 'entrada' : 'salida'} de "${clip.name}".`
      );
      return;
    }

    if (effectId) {
      e.preventDefault();
      e.stopPropagation();
      applyEffectToClip(clip.id, effectId);
    }
  };

  const cycleTrackColor = (track: TimelineTrack) => {
    const idx = TRACK_COLORS.findIndex((c) => c.hex === track.color);
    const next = TRACK_COLORS[(idx + 1) % TRACK_COLORS.length].hex;
    updateTrack(track.id, { color: next });
  };

  const hasSelectedClips = selectedClipIds.length > 0;
  const isMaximized = timelineMode === 'maximized';

  const modeButtons: ReadonlyArray<{ id: TimelineMode; label: string }> = [
    { id: 'compact', label: 'Compacta' },
    { id: 'normal', label: 'Normal' },
    { id: 'expanded', label: 'Amplia' },
  ];

  return (
    <section
      aria-label="Línea de tiempo multipista"
      style={isMaximized ? undefined : { height: timelineHeightPx }}
      className={`shrink-0 flex flex-col bg-[var(--bc-bg-rail)] border-t border-[var(--bc-border)] select-none min-h-0 ${
        isMaximized ? 'flex-1' : ''
      }`}
    >
      {/* Toolbar */}
      <div className="h-9 shrink-0 flex items-center justify-between gap-2 px-2.5 bg-[var(--bc-bg-panel)] border-b border-[var(--bc-border)]">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0">
          <select
            aria-label="Tipo de pista"
            value={newTrackKind}
            onChange={(e) => setNewTrackKind(e.target.value as TrackKind)}
            className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
          >
            {(
              ['video', 'audio', 'image', 'text', 'caption', 'shape', 'chart', 'layer', 'adjustment', 'particle', 'camera', 'composition'] as const
            ).map((k) => (
              <option key={k} value={k}>
                {TRACK_KIND_LABELS[k]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => addTrack(newTrackKind)}
            className="flex items-center gap-1 h-6 px-2 rounded text-[11px] font-medium bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>Pista</span>
          </button>

          <span className="h-4 w-px bg-[var(--bc-border)] mx-0.5 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => splitClipAtPlayhead()}
            disabled={!hasSelectedClips}
            title="Dividir clip en cabezal (S)"
            className="flex items-center gap-1 h-6 px-2 rounded text-[11px] text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-35 whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3 h-3" />
            <span className="hidden xl:inline">Dividir</span>
          </button>
          <button
            type="button"
            onClick={copySelectedClips}
            disabled={!hasSelectedClips}
            title="Copiar (Ctrl+C)"
            className="h-6 w-6 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-35"
          >
            <Copy className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={pasteClipsAtPlayhead}
            disabled={clipboardClips.length === 0}
            title="Pegar en cabezal (Ctrl+V)"
            className="h-6 w-6 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-35"
          >
            <ClipboardPaste className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={duplicateSelectedClips}
            disabled={!hasSelectedClips}
            title="Duplicar clips seleccionados (Ctrl+D)"
            className="hidden sm:flex items-center gap-1 h-6 px-1.5 rounded text-[11px] text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-35 whitespace-nowrap shrink-0"
          >
            <span>Duplicar</span>
          </button>
          <button
            type="button"
            onClick={() => setSectionPromptOpen((v) => !v)}
            disabled={!hasSelectedClips}
            title="Agrupar clips seleccionados en una sección duplicable"
            className="flex items-center gap-1 h-6 px-1.5 rounded text-[11px] text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-35 whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-3 h-3" />
            <span className="hidden xl:inline">Sección</span>
          </button>
          <button
            type="button"
            onClick={removeSelectedClips}
            disabled={!hasSelectedClips}
            title="Eliminar selección (Supr)"
            className="h-6 w-6 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:text-[var(--bc-danger-text)] hover:bg-[var(--bc-danger-bg)] disabled:opacity-35"
          >
            <Trash2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={toggleSnapping}
            title="Ajuste magnético a fotogramas"
            style={
              activeTimeline.snappingEnabled
                ? { backgroundColor: 'var(--bc-accent-soft)', color: 'var(--bc-accent-text)' }
                : undefined
            }
            className={`flex items-center gap-1 h-6 px-1.5 rounded text-[11px] font-medium whitespace-nowrap shrink-0 ${
              activeTimeline.snappingEnabled
                ? ''
                : 'text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]'
            }`}
          >
            <Magnet className="w-3 h-3" />
            <span className="hidden lg:inline">Snap</span>
          </button>
        </div>

        {/* Right: Adaptive height modes, vertical zoom, horizontal zoom, help */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden lg:flex items-center gap-0.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] p-0.5">
            {modeButtons.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setTimelineMode(m.id)}
                style={
                  timelineMode === m.id
                    ? { background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }
                    : undefined
                }
                className={`h-5 px-1.5 rounded text-[10px] font-medium whitespace-nowrap transition-colors ${
                  timelineMode === m.id
                    ? ''
                    : 'text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fitTimelineHeightToContent}
            title="Ajustar altura automáticamente al número de pistas"
            className="hidden md:flex h-6 w-6 items-center justify-center rounded border border-[var(--bc-border)] text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <Rows3 className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => setTimelineMode(isMaximized ? 'normal' : 'maximized')}
            title={isMaximized ? 'Restaurar vista del editor' : 'Mostrar solo la línea de tiempo'}
            style={
              isMaximized
                ? {
                    borderColor: 'var(--bc-accent)',
                    backgroundColor: 'var(--bc-accent-soft)',
                    color: 'var(--bc-accent-text)',
                  }
                : undefined
            }
            className={`h-6 px-1.5 rounded border text-[10.5px] flex items-center gap-1 transition-colors ${
              isMaximized
                ? ''
                : 'border-[var(--bc-border)] text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]'
            }`}
          >
            {isMaximized ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            <span className="hidden xl:inline">{isMaximized ? 'Restaurar' : 'Solo línea'}</span>
          </button>

          <span className="h-4 w-px bg-[var(--bc-border)] hidden md:inline-block" aria-hidden="true" />

          {/* Vertical track scale zoom */}
          <div className="hidden xl:flex items-center gap-1" title="Altura vertical de las pistas">
            <span className="text-[9.5px] text-[var(--bc-text-muted)]">Alt.</span>
            <input
              type="range"
              min={0.7}
              max={1.8}
              step={0.05}
              value={timelineTrackScale}
              onChange={(e) => setTimelineTrackScale(Number(e.target.value))}
              aria-label="Zoom vertical de pistas"
              className="w-14 bc-slider"
            />
          </div>

          {/* Horizontal zoom */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTimelineZoom(pxPerSec - 20)}
              aria-label="Alejar línea de tiempo"
              className="h-6 w-5 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
            >
              <Minus className="w-3 h-3" />
            </button>
            <input
              type="range"
              min={12}
              max={360}
              value={pxPerSec}
              onChange={(e) => setTimelineZoom(Number(e.target.value))}
              aria-label="Zoom horizontal de línea de tiempo"
              className="w-20 bc-slider"
            />
            <button
              type="button"
              onClick={() => setTimelineZoom(pxPerSec + 20)}
              aria-label="Acercar línea de tiempo"
              className="h-6 w-5 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={fitHorizontalZoom}
              title="Ajustar zoom horizontal al contenido"
              className="h-6 px-1.5 rounded border border-[var(--bc-border)] text-[10px] font-medium text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] whitespace-nowrap"
            >
              Ajustar
            </button>
            <span className="hidden sm:inline text-[10.5px] font-mono-tabular text-[var(--bc-text-muted)] w-11 text-right">
              {pxPerSec}px
            </span>
          </div>

          <HelpButton topicId="timeline-adapt" label="Línea de tiempo adaptable" />
        </div>
      </div>

      {/* Quick layer & beat marker bar */}
      <div className="h-7 shrink-0 flex items-center justify-between gap-2 px-2.5 bg-[var(--bc-bg-rail)] border-b border-[var(--bc-border)] overflow-x-auto text-[10.5px]">
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[10px] text-[var(--bc-text-muted)] mr-0.5">Capas:</span>
          <button type="button" onClick={() => addBackgroundLayer()} className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)]">+ Fondo</button>
          <button type="button" onClick={() => addTextLayer('Título')} className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)]">+ Texto</button>
          <button type="button" onClick={() => addShapeLayer('rounded-rect')} className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)]">+ Forma</button>
          <button type="button" onClick={() => addAdjustmentLayer()} className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)]">+ Ajuste</button>
          <button type="button" onClick={() => addParticleLayer('sparkles')} className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)]">+ Partículas</button>
          <button type="button" onClick={() => addCameraLayer()} className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)]">+ Cámara</button>
          <button type="button" onClick={() => addVisualizerLayer('bars')} className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)]">+ Visualizador</button>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => addMarker(playheadTicks)}
            title="Añadir marcador en el cabezal"
            className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1"
          >
            <Bookmark className="w-2.5 h-2.5" />
            <span>+ Marcador</span>
          </button>
          {markers.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => jumpToBeatMarker('prev')}
                title="Ir al marcador anterior"
                className="h-5 w-5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center justify-center"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => jumpToBeatMarker('next')}
                title="Ir al siguiente marcador"
                className="h-5 w-5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center justify-center"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </>
          )}
          {firstAudioMedia && (
            <button
              type="button"
              onClick={() => void generateBeatMarkersFromAudio(firstAudioMedia.id)}
              title="Detectar beats del audio principal y marcarlos en la regla"
              className="h-5 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1 text-[var(--bc-accent-text)]"
            >
              <Activity className="w-2.5 h-2.5" />
              <span>Detectar beats</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick inline section creation bar */}
      {sectionPromptOpen && (
        <div className="shrink-0 flex items-center gap-2 px-3 py-1.5 bg-[var(--bc-bg-elevated)] border-b border-[var(--bc-border)] text-[12px]">
          <span className="text-[var(--bc-text-secondary)]">Nueva sección con {selectedClipIds.length} clip(s):</span>
          <input
            type="text"
            value={sectionName}
            onChange={(e) => setSectionName(e.target.value)}
            placeholder="Ej. Intro, Escena 1"
            className="h-6 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px]"
          />
          <input
            type="color"
            value={sectionColor}
            onChange={(e) => setSectionColor(e.target.value)}
            className="h-6 w-7 rounded border border-[var(--bc-border)]"
          />
          <button
            type="button"
            onClick={() => {
              createSectionFromSelection(sectionName, sectionColor);
              setSectionPromptOpen(false);
              setSectionName('Sección');
            }}
            className="h-6 px-2.5 rounded font-medium"
            style={{
              background: 'var(--bc-button-fill)',
              color: 'var(--bc-button-contrast)',
            }}
          >
            Crear
          </button>
          <button
            type="button"
            onClick={() => setSectionPromptOpen(false)}
            className="h-6 px-2 rounded text-[var(--bc-text-muted)] hover:bg-[var(--bc-bg-hover)]"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Track headers + scrollable ruler/lanes */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Headers */}
        <div
          style={{ width: HEADER_WIDTH }}
          className="shrink-0 flex flex-col bg-[var(--bc-bg-panel)] border-r border-[var(--bc-border)] overflow-y-auto"
        >
          <div
            style={{ height: RULER_HEIGHT + (sections.length > 0 ? SECTION_LANE_HEIGHT : 0) }}
            className="shrink-0 border-b border-[var(--bc-border)] px-3 flex items-center justify-between text-[11px] font-medium text-[var(--bc-text-muted)]"
          >
            <span>Pistas ({sortedTracks.length})</span>
            <span className="text-[10px] font-mono-tabular">{Math.round(timelineTrackScale * 100)}%</span>
          </div>

          {visibleTracks.map((track) => {
            const trackColor = track.color ?? DEFAULT_TRACK_COLOR[track.kind];
            const isChild = Boolean(track.parentTrackId);
            const hasChildren = sortedTracks.some((t) => t.parentTrackId === track.id);
            const rowH = scaledHeight(track);

            return (
              <div
                key={track.id}
                style={{ height: rowH }}
                className={`relative shrink-0 border-b border-[var(--bc-border)] pr-2 flex flex-col justify-center gap-0.5 ${
                  isChild ? 'pl-5' : 'pl-2.5'
                } ${track.hidden ? 'opacity-60' : ''}`}
              >
                {showTrackColors && (
                  <button
                    type="button"
                    onClick={() => cycleTrackColor(track)}
                    title="Cambiar color de pista"
                    className="absolute left-0 top-0 bottom-0 w-1.5"
                    style={{ backgroundColor: trackColor }}
                  />
                )}

                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1 min-w-0">
                    {hasChildren && (
                      <button
                        type="button"
                        onClick={() => updateTrack(track.id, { collapsed: !track.collapsed })}
                        className="text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                      >
                        {track.collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    )}
                    {editingTrackId === track.id ? (
                      <input
                        autoFocus
                        type="text"
                        value={editingTrackName}
                        onChange={(e) => setEditingTrackName(e.target.value)}
                        onBlur={() => {
                          updateTrack(track.id, { name: editingTrackName.trim() || track.name });
                          setEditingTrackId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            updateTrack(track.id, { name: editingTrackName.trim() || track.name });
                            setEditingTrackId(null);
                          }
                        }}
                        className="w-24 h-5 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-accent)] text-[11px]"
                      />
                    ) : (
                      <button
                        type="button"
                        onDoubleClick={() => {
                          setEditingTrackId(track.id);
                          setEditingTrackName(track.name);
                        }}
                        title="Doble clic para renombrar pista"
                        className="text-[11px] font-semibold truncate"
                      >
                        {track.name}
                      </button>
                    )}
                    <span className="text-[9.5px] text-[var(--bc-text-muted)] truncate">
                      {TRACK_KIND_LABELS[track.kind]}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveTrackOrder(track.id, 'up')}
                      title="Subir capa"
                      className="h-4 w-4 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                    >
                      <ArrowUp className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTrackOrder(track.id, 'down')}
                      title="Bajar capa"
                      className="h-4 w-4 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                    >
                      <ArrowDown className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTrack(track.id)}
                      title={`Eliminar pista ${track.name}`}
                      className="h-4 w-4 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5">
                    {track.kind !== 'audio' && (
                      <button
                        type="button"
                        onClick={() => updateTrack(track.id, { hidden: !track.hidden })}
                        title={track.hidden ? 'Mostrar pista en el visor' : 'Ocultar pista del visor'}
                        className="h-5 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                        style={track.hidden ? { color: 'var(--bc-warn-text)', backgroundColor: 'var(--bc-bg-elevated)' } : undefined}
                      >
                        {track.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                    )}
                    {(track.kind === 'audio' || track.kind === 'video') && (
                      <button
                        type="button"
                        onClick={() => updateTrack(track.id, { muted: !track.muted })}
                        title={track.muted ? 'Activar audio' : 'Silenciar'}
                        className="h-5 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                        style={track.muted ? { color: 'var(--bc-danger-text)' } : undefined}
                      >
                        {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateTrack(track.id, { locked: !track.locked })}
                      title={track.locked ? 'Desbloquear' : 'Bloquear'}
                      className="h-5 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                      style={track.locked ? { color: 'var(--bc-warn-text)' } : undefined}
                    >
                      {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                    {!isChild && (
                      <button
                        type="button"
                        onClick={() => addTrack(track.kind, track.id)}
                        title="Añadir subcapa relacionada"
                        className="h-5 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                      >
                        <Layers className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {track.kind === 'audio' && (
                    <div className="flex items-center gap-1 min-w-0">
                      <select
                        aria-label="Categoría de audio"
                        value={track.category ?? 'General'}
                        onChange={(e) => updateTrack(track.id, { category: e.target.value })}
                        className="h-4 text-[9.5px] bg-transparent text-[var(--bc-text-muted)] max-w-[64px] focus:outline-none"
                      >
                        {AUDIO_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.05}
                        value={track.volume ?? 1}
                        onChange={(e) => updateTrack(track.id, { volume: Number(e.target.value) })}
                        title={`Volumen ${Math.round((track.volume ?? 1) * 100)}%`}
                        className="w-10 bc-slider"
                      />
                    </div>
                  )}
                </div>

                {/* Resize handle */}
                <div
                  onPointerDown={(e) => handleTrackResizeStart(e, track)}
                  className="absolute left-0 right-0 bottom-0 h-1.5 cursor-ns-resize hover:bg-[var(--bc-accent)]/40"
                />
              </div>
            );
          })}
        </div>

        {/* Scrollable ruler + sections + track lanes */}
        <div
          ref={scrollRef}
          onWheel={handleTimelineWheel}
          className="flex-1 min-w-0 overflow-x-auto overflow-y-auto bg-[var(--bc-bg-base)]"
        >
          <div style={{ width: totalWidthPx }} className="relative min-w-full">
            {/* Time ruler */}
            <div
              style={{ height: RULER_HEIGHT }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                scrubFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) scrubFromClientX(e.clientX);
              }}
              className="sticky top-0 z-20 bg-[var(--bc-bg-panel)] border-b border-[var(--bc-border)] cursor-ew-resize"
            >
              {rulerTicks.map(({ sec, isMajor }) => (
                <div
                  key={sec}
                  style={{ left: sec * pxPerSec }}
                  className="absolute top-0 bottom-0 pointer-events-none"
                >
                  <div
                    className={`w-px absolute bottom-0 ${isMajor ? 'h-3' : 'h-1.5'}`}
                    style={{ backgroundColor: isMajor ? 'var(--bc-border-strong)' : 'var(--bc-border)' }}
                  />
                  {isMajor && (
                    <span className="absolute top-1 left-1 text-[10px] font-mono-tabular text-[var(--bc-text-muted)] whitespace-nowrap">
                      {formatRulerTick(secondsToTicks(sec), showFrameLabels, project.settings.frameRate)}
                    </span>
                  )}
                </div>
              ))}
              {markers.map((mk) => (
                <button
                  key={mk.id}
                  type="button"
                  title={`${mk.label} (${formatShortDuration(mk.timeTicks)}) — Clic para ir, clic derecho para quitar`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setPlayheadTicks(mk.timeTicks, false);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeMarker(mk.id);
                  }}
                  style={{ left: ticksToSeconds(mk.timeTicks) * pxPerSec, backgroundColor: mk.color }}
                  className="absolute bottom-0 w-2 h-2.5 -translate-x-1/2 rounded-t-sm opacity-90 hover:scale-125 transition-transform"
                />
              ))}
            </div>

            {/* Sections bar */}
            {sections.length > 0 && (
              <div
                style={{ height: SECTION_LANE_HEIGHT }}
                className="relative bg-[var(--bc-bg-rail)] border-b border-[var(--bc-border)]"
              >
                {sections.map((sec) => {
                  const left = ticksToSeconds(sec.startTicks) * pxPerSec;
                  const width = Math.max(48, ticksToSeconds(sec.endTicks - sec.startTicks) * pxPerSec);
                  return (
                    <div
                      key={sec.id}
                      style={{ left, width, borderColor: sec.color, backgroundColor: `${sec.color}28` }}
                      className="absolute top-0.5 bottom-0.5 rounded border px-1.5 flex items-center justify-between gap-1 text-[10px] font-medium"
                    >
                      <span className="truncate">{sec.name}</span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => duplicateSectionById(sec.id)}
                          title="Duplicar sección completa de forma independiente"
                          className="hover:opacity-100 opacity-75"
                        >
                          <Copy className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSectionById(sec.id)}
                          title="Desagrupar sección"
                          className="hover:opacity-100 opacity-75"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Track lanes */}
            <div ref={lanesRef} className="relative">
              {visibleTracks.map((track, rowIdx) => {
                const items = activeTimeline.items.filter((i) => i.trackId === track.id);
                const trackColor = track.color ?? DEFAULT_TRACK_COLOR[track.kind];
                const isDropHere = dropIndicator?.trackId === track.id;
                const rowH = scaledHeight(track);

                return (
                  <div
                    key={track.id}
                    style={{
                      height: rowH,
                      backgroundColor:
                        rowIdx % 2 === 0 ? 'var(--bc-track-lane-a)' : 'var(--bc-track-lane-b)',
                    }}
                    onDragOver={(e) => handleTrackDragOver(e, track)}
                    onDragLeave={() => setDropIndicator(null)}
                    onDrop={(e) => handleTrackDrop(e, track)}
                    onClick={(e) => {
                      clearClipSelection();
                      scrubFromClientX(e.clientX);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      openEditorContextMenu(e.clientX, e.clientY, null);
                    }}
                    className={`relative border-b border-[var(--bc-border-subtle)] ${
                      track.hidden ? 'opacity-45' : ''
                    } ${isDropHere && !dropIndicator?.valid ? 'bg-red-500/10' : ''}`}
                  >
                    {/* Visual drop insertion indicator */}
                    {isDropHere && dropIndicator && (
                      <div
                        style={{
                          left: dropIndicator.x,
                          backgroundColor: dropIndicator.valid ? 'var(--bc-accent)' : '#EF4444',
                        }}
                        className="absolute top-0 bottom-0 w-0.5 z-30 pointer-events-none"
                      >
                        {dropIndicator.reason && (
                          <span className="absolute top-1 left-2 whitespace-nowrap px-1.5 py-0.5 rounded bg-red-600 text-white text-[9.5px]">
                            {dropIndicator.reason}
                          </span>
                        )}
                      </div>
                    )}

                    {items.map((clip) => {
                      const sourceMedia = clip.sourceMediaId ? mediaMap.get(clip.sourceMediaId) : undefined;
                      const isMissing = sourceMedia?.availability === 'missing';
                      const isSelected = selectedClipIds.includes(clip.id);
                      const leftPx = ticksToSeconds(clip.startTicks) * pxPerSec;
                      const widthPx = Math.max(16, ticksToSeconds(clip.durationTicks) * pxPerSec);
                      const peaks = clip.sourceMediaId ? waveforms[clip.sourceMediaId] : undefined;
                      const baseColor = isMissing ? '#DC2626' : clip.color ?? trackColor;
                      const kfGroups = getUniqueClipKeyframeGroups(clip);
                      const hint = clipDropHint?.clipId === clip.id ? clipDropHint.kind : null;

                      return (
                        <div
                          key={clip.id}
                          style={{
                            left: leftPx,
                            width: widthPx,
                            backgroundColor: `${baseColor}${isSelected ? '55' : '30'}`,
                            borderColor: hint === 'effect' ? '#38BDF8' : isSelected ? 'var(--bc-accent)' : baseColor,
                            boxShadow: hint === 'effect' ? '0 0 0 2px rgba(56,189,248,0.55)' : undefined,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            selectClip(clip.id, e.shiftKey || e.ctrlKey || e.metaKey);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (clip.type === 'composition') {
                              if (clip.creditsConfig) setCreditsModalClipId(clip.id);
                              else if (clip.endSequenceTemplate) setEndSequenceModalClipId(clip.id);
                              else openNestedComposition(clip.nestedTimelineId);
                            }
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (!selectedClipIds.includes(clip.id)) {
                              selectClip(clip.id, false);
                            }
                            openEditorContextMenu(e.clientX, e.clientY, clip.id);
                          }}
                          onPointerDown={(e) => handleClipPointerDown(e, clip, 'move')}
                          onDragOver={(e) => handleClipDragOver(e, clip)}
                          onDragLeave={() => setClipDropHint(null)}
                          onDrop={(e) => handleClipDrop(e, clip)}
                          className={`group absolute top-1 bottom-1 rounded border overflow-hidden flex items-center cursor-grab active:cursor-grabbing ${
                            clip.enabled ? '' : 'opacity-45'
                          } ${clip.locked ? 'cursor-not-allowed' : ''}`}
                        >
                          {showWaveforms && clip.type === 'audio' && peaks && (
                            <AudioWaveformBars peaks={peaks} color={baseColor} />
                          )}

                          {/* Transition drop edge feedback */}
                          {hint === 'transition-in' && (
                            <div className="absolute left-0 top-0 bottom-0 w-3 bg-[#38BDF8]/75 z-30 pointer-events-none" />
                          )}
                          {hint === 'transition-out' && (
                            <div className="absolute right-0 top-0 bottom-0 w-3 bg-[#38BDF8]/75 z-30 pointer-events-none" />
                          )}

                          {/* Left trim handle */}
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, 'trim-left')}
                            title="Recortar inicio"
                            className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 z-20"
                          />

                          <div className="relative z-10 px-2.5 min-w-0 flex items-center gap-1.5 pointer-events-none -mt-1.5">
                            {isMissing && <AlertTriangle className="w-3 h-3 shrink-0 text-[#F5A3AA]" />}
                            <span className="text-[11px] font-medium truncate text-[var(--bc-text-primary)]">
                              {clip.name}
                            </span>
                            {widthPx > 125 && (
                              <span className="text-[10px] opacity-75 font-mono-tabular shrink-0">
                                {formatShortDuration(clip.durationTicks)}
                              </span>
                            )}
                            {clip.effects.length > 0 && widthPx > 85 && (
                              <span className="text-[9.5px] font-mono-tabular opacity-80 shrink-0">
                                fx:{clip.effects.length}
                              </span>
                            )}
                            {(clip.masks?.length ?? 0) > 0 && widthPx > 110 && (
                              <span className="text-[9.5px] font-mono-tabular opacity-80 shrink-0">
                                M:{clip.masks!.length}
                              </span>
                            )}
                          </div>

                          {/* Interactive Keyframe Diamonds directly on the clip */}
                          {kfGroups.length > 0 && (
                            <div className="absolute left-0 right-0 bottom-0.5 h-3.5 z-20 pointer-events-none">
                              {kfGroups.map((grp) => {
                                const pct = Math.max(
                                  2,
                                  Math.min(98, (grp.timeTicks / Math.max(1, clip.durationTicks)) * 100)
                                );
                                return (
                                  <button
                                    key={grp.timeTicks}
                                    type="button"
                                    title={`Keyframe (${grp.entries.length}) en ${formatShortDuration(grp.timeTicks)} — haz clic para ir o arrastra para mover`}
                                    onPointerDown={(e) => handleKeyframeDiamondPointerDown(e, clip, grp)}
                                    style={{ left: `${pct}%` }}
                                    className="pointer-events-auto absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 flex items-center justify-center text-[10px] leading-none text-[#FDE047] hover:scale-125 transition-transform cursor-ew-resize drop-shadow"
                                  >
                                    ◆
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Transition edge markers */}
                          {clip.transitions.map((tr) => (
                            <div
                              key={tr.id}
                              style={{ backgroundColor: 'var(--bc-accent)' }}
                              className={`absolute top-0 bottom-0 w-1.5 opacity-65 pointer-events-none ${
                                tr.placement === 'in' ? 'left-0' : 'right-0'
                              }`}
                            />
                          ))}

                          {/* Right trim handle */}
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, 'trim-right')}
                            title="Recortar final"
                            className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 z-20"
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Marker guide lines */}
              {markers.map((mk) => (
                <div
                  key={`line-${mk.id}`}
                  style={{ left: ticksToSeconds(mk.timeTicks) * pxPerSec, backgroundColor: mk.color }}
                  className="pointer-events-none absolute top-0 bottom-0 w-px opacity-30 z-10"
                />
              ))}

              {/* Playhead */}
              <div
                style={{ transform: `translateX(${playheadX}px)`, backgroundColor: 'var(--bc-accent)' }}
                className="pointer-events-none absolute -top-7 bottom-0 left-0 z-30 w-px"
              >
                <div
                  style={{ backgroundColor: 'var(--bc-accent)' }}
                  className="w-2.5 h-2.5 -ml-[4.5px] rotate-45 -mt-0.5 rounded-[1px]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
