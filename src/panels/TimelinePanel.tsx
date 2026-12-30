import { useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Minus,
  Plus,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { computeTimelineDurationTicks } from '../core/timeline/operations';
import {
  formatRulerTick,
  formatShortDuration,
  secondsToTicks,
  ticksToSeconds,
} from '../core/timeline/timebase';
import { useEditorStore } from '../stores/editorStore';
import type { TimelineItem, TimelineTrack } from '../types/timeline';

const HEADER_WIDTH = 168;
const RULER_HEIGHT = 28;
const MIN_TIMELINE_SECONDS = 30;

function pickTickIntervalSeconds(pixelsPerSecond: number): { major: number; minor: number } {
  if (pixelsPerSecond >= 200) return { major: 1, minor: 0.25 };
  if (pixelsPerSecond >= 110) return { major: 2, minor: 0.5 };
  if (pixelsPerSecond >= 55) return { major: 5, minor: 1 };
  if (pixelsPerSecond >= 28) return { major: 10, minor: 2 };
  return { major: 15, minor: 5 };
}

function clipColorClasses(item: TimelineItem, isMissing: boolean, isSelected: boolean): string {
  if (isMissing) {
    return isSelected
      ? 'bg-[#3D1E22] border-[#E06C75] text-[#FBD5D8]'
      : 'bg-[#2E171A] border-[#8C3A42] text-[#F5A3AA]';
  }
  if (item.type === 'audio') {
    return isSelected
      ? 'bg-[#254A40] border-[#60A5FA] text-[#ECEDF0]'
      : 'bg-[#1C352E] border-[#2F6657] text-[#D7ECE6]';
  }
  if (item.type === 'image' || item.type === 'overlay') {
    return isSelected
      ? 'bg-[#463B5E] border-[#60A5FA] text-[#ECEDF0]'
      : 'bg-[#332B45] border-[#5D4D82] text-[#E4DDF5]';
  }
  if (item.type === 'text') {
    return isSelected
      ? 'bg-[#4A402E] border-[#60A5FA] text-[#ECEDF0]'
      : 'bg-[#362F22] border-[#705F3E] text-[#F0E6CE]';
  }
  return isSelected
    ? 'bg-[#2B4366] border-[#60A5FA] text-[#ECEDF0]'
    : 'bg-[#1F314A] border-[#3B5B8A] text-[#DDE9FA]';
}

interface ActiveDrag {
  mode: 'move' | 'trim-left' | 'trim-right';
  clipId: string;
  startClientX: number;
  origStartTicks: number;
  origEndTicks: number;
  origTrackId: string;
}

export function TimelinePanel() {
  const project = useEditorStore((s) => s.project);
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const selection = useEditorStore((s) => s.selection);

  const setSelection = useEditorStore((s) => s.setSelection);
  const setPlayheadTicks = useEditorStore((s) => s.setPlayheadTicks);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const addTrack = useEditorStore((s) => s.addTrack);
  const removeTrack = useEditorStore((s) => s.removeTrack);
  const updateTrack = useEditorStore((s) => s.updateTrack);
  const addMediaToTimeline = useEditorStore((s) => s.addMediaToTimeline);
  const removeClip = useEditorStore((s) => s.removeClip);
  const splitClipAtPlayhead = useEditorStore((s) => s.splitClipAtPlayhead);
  const setTimelineZoom = useEditorStore((s) => s.setTimelineZoom);
  const toggleSnapping = useEditorStore((s) => s.toggleSnapping);
  const beginTimelineGesture = useEditorStore((s) => s.beginTimelineGesture);
  const previewMoveClip = useEditorStore((s) => s.previewMoveClip);
  const previewTrimClipLeft = useEditorStore((s) => s.previewTrimClipLeft);
  const previewTrimClipRight = useEditorStore((s) => s.previewTrimClipRight);
  const commitTimelineGesture = useEditorStore((s) => s.commitTimelineGesture);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lanesRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  const [dropTrackId, setDropTrackId] = useState<string | null>(null);

  const pxPerSec = project.timeline.zoomPixelsPerSecond;
  const mediaMap = useMemo(
    () => new Map(project.media.map((m) => [m.id, m])),
    [project.media]
  );

  const sortedTracks = useMemo(
    () => [...project.timeline.tracks].sort((a, b) => a.order - b.order),
    [project.timeline.tracks]
  );

  const contentDurationTicks = useMemo(
    () => computeTimelineDurationTicks(project.timeline),
    [project.timeline]
  );

  const totalSeconds = Math.max(
    MIN_TIMELINE_SECONDS,
    Math.ceil(ticksToSeconds(contentDurationTicks)) + 15
  );
  const totalWidthPx = Math.round(totalSeconds * pxPerSec);
  const playheadX = ticksToSeconds(playheadTicks) * pxPerSec;
  const selectedClipId = selection.kind === 'clip' ? selection.clipId : null;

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

  const scrubFromClientX = (clientX: number) => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;
    const rect = scrollEl.getBoundingClientRect();
    const x = Math.max(0, clientX - rect.left + scrollEl.scrollLeft);
    setIsPlaying(false);
    setPlayheadTicks(secondsToTicks(x / pxPerSec), project.timeline.snappingEnabled);
  };

  const handleRulerPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubFromClientX(e.clientX);
  };

  const handleRulerPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    scrubFromClientX(e.clientX);
  };

  const findTrackIdAtClientY = (clientY: number): string | null => {
    const container = lanesRef.current;
    if (!container) return null;
    const rect = container.getBoundingClientRect();
    let offset = clientY - rect.top;
    for (const track of sortedTracks) {
      if (offset >= 0 && offset < track.heightPx) {
        return track.id;
      }
      offset -= track.heightPx;
    }
    return null;
  };

  const handleClipPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    clip: TimelineItem,
    mode: ActiveDrag['mode']
  ) => {
    e.stopPropagation();
    setSelection({ kind: 'clip', clipId: clip.id });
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
        commitTimelineGesture(drag.mode === 'move' ? 'Move clip' : 'Trim clip');
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTrackResizeStart = (e: ReactPointerEvent<HTMLDivElement>, track: TimelineTrack) => {
    e.stopPropagation();
    const startY = e.clientY;
    const startHeight = track.heightPx;

    const onMove = (moveEvent: PointerEvent) => {
      const next = Math.max(38, Math.min(140, Math.round(startHeight + (moveEvent.clientY - startY))));
      updateTrack(track.id, { heightPx: next });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTrackDrop = (e: DragEvent<HTMLDivElement>, trackId: string) => {
    e.preventDefault();
    setDropTrackId(null);
    const mediaId = e.dataTransfer.getData('application/x-breathecut-media-id');
    if (!mediaId) return;
    const scrollEl = scrollRef.current;
    if (!scrollEl) {
      addMediaToTimeline(mediaId, trackId);
      return;
    }
    const rect = scrollEl.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left + scrollEl.scrollLeft);
    addMediaToTimeline(mediaId, trackId, secondsToTicks(x / pxPerSec));
  };

  return (
    <section
      aria-label="Timeline workspace"
      className="h-[272px] shrink-0 flex flex-col bg-[#111317] border-t border-[#252932] select-none min-h-0"
    >
      {/* Timeline toolbar */}
      <div className="h-9 shrink-0 flex items-center justify-between gap-3 px-3 bg-[#14161B] border-b border-[#252932]">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => addTrack('video')}
            className="flex items-center gap-1 h-6 px-2 rounded text-[11.5px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>Video Track</span>
          </button>
          <button
            type="button"
            onClick={() => addTrack('audio')}
            className="flex items-center gap-1 h-6 px-2 rounded text-[11.5px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>Audio Track</span>
          </button>
          <button
            type="button"
            onClick={() => addTrack('layer')}
            className="flex items-center gap-1 h-6 px-2 rounded text-[11.5px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>Layer Track</span>
          </button>

          <span className="h-4 w-px bg-[#252932] mx-1 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => splitClipAtPlayhead()}
            disabled={!selectedClipId}
            title="Split selected clip at playhead"
            className="flex items-center gap-1 h-6 px-2 rounded text-[11.5px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] disabled:text-[#454B57] disabled:hover:bg-transparent whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3 h-3" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => selectedClipId && removeClip(selectedClipId)}
            disabled={!selectedClipId}
            title="Remove selected clip (Delete)"
            className="flex items-center gap-1 h-6 px-2 rounded text-[11.5px] font-medium text-[#A1A7B3] hover:text-[#F5A3AA] hover:bg-[#2A1B1E] disabled:text-[#454B57] disabled:hover:bg-transparent whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            <span>Delete</span>
          </button>
          <button
            type="button"
            onClick={toggleSnapping}
            title="Toggle frame snapping"
            className={`flex items-center gap-1 h-6 px-2 rounded text-[11.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              project.timeline.snappingEnabled
                ? 'bg-[#3B82F6]/20 text-[#93C5FD]'
                : 'text-[#6E7585] hover:text-[#A1A7B3]'
            }`}
          >
            <Magnet className="w-3 h-3" />
            <span>Snap</span>
          </button>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setTimelineZoom(pxPerSec - 20)}
            aria-label="Zoom out timeline"
            className="h-6 w-6 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730]"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={12}
            max={360}
            value={pxPerSec}
            onChange={(e) => setTimelineZoom(Number(e.target.value))}
            aria-label="Timeline zoom"
            className="w-24 bc-slider"
          />
          <button
            type="button"
            onClick={() => setTimelineZoom(pxPerSec + 20)}
            aria-label="Zoom in timeline"
            className="h-6 w-6 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730]"
          >
            <Plus className="w-3 h-3" />
          </button>
          <span className="text-[11px] font-mono-tabular text-[#6E7585] w-12 text-right">
            {pxPerSec} px/s
          </span>
        </div>
      </div>

      {/* Main split: Fixed track headers + horizontally scrollable lanes */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Track Headers */}
        <div
          style={{ width: HEADER_WIDTH }}
          className="shrink-0 flex flex-col bg-[#14161B] border-r border-[#252932] overflow-y-auto"
        >
          <div
            style={{ height: RULER_HEIGHT }}
            className="shrink-0 border-b border-[#252932] px-3 flex items-center text-[11px] font-medium text-[#6E7585]"
          >
            Tracks
          </div>

          {sortedTracks.map((track) => (
            <div
              key={track.id}
              style={{ height: track.heightPx }}
              className="relative shrink-0 border-b border-[#252932] px-2.5 flex flex-col justify-center gap-1"
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[12px] font-semibold text-[#ECEDF0] truncate">
                    {track.name}
                  </span>
                  <span className="text-[10.5px] text-[#6E7585] capitalize">
                    {track.kind}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeTrack(track.id)}
                  title={`Remove track ${track.name}`}
                  aria-label={`Remove track ${track.name}`}
                  className="h-5 w-5 flex items-center justify-center rounded text-[#555C6B] hover:text-[#F5A3AA] hover:bg-[#2A1B1E]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                {track.kind !== 'audio' && (
                  <button
                    type="button"
                    onClick={() => updateTrack(track.id, { hidden: !track.hidden })}
                    title={track.hidden ? 'Show track' : 'Hide track'}
                    aria-label={track.hidden ? `Show ${track.name}` : `Hide ${track.name}`}
                    className={`h-5 w-5 flex items-center justify-center rounded ${
                      track.hidden ? 'text-[#E5B567] bg-[#2B2214]' : 'text-[#6E7585] hover:text-[#ECEDF0]'
                    }`}
                  >
                    {track.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                )}
                {track.kind !== 'layer' && (
                  <button
                    type="button"
                    onClick={() => updateTrack(track.id, { muted: !track.muted })}
                    title={track.muted ? 'Unmute track' : 'Mute track'}
                    aria-label={track.muted ? `Unmute ${track.name}` : `Mute ${track.name}`}
                    className={`h-5 w-5 flex items-center justify-center rounded ${
                      track.muted ? 'text-[#F5A3AA] bg-[#2B1517]' : 'text-[#6E7585] hover:text-[#ECEDF0]'
                    }`}
                  >
                    {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => updateTrack(track.id, { locked: !track.locked })}
                  title={track.locked ? 'Unlock track' : 'Lock track'}
                  aria-label={track.locked ? `Unlock ${track.name}` : `Lock ${track.name}`}
                  className={`h-5 w-5 flex items-center justify-center rounded ${
                    track.locked ? 'text-[#E5B567] bg-[#2B2214]' : 'text-[#6E7585] hover:text-[#ECEDF0]'
                  }`}
                >
                  {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                </button>
              </div>

              {/* Track height resize handle */}
              <div
                onPointerDown={(e) => handleTrackResizeStart(e, track)}
                title="Drag to resize track height"
                className="absolute left-0 right-0 bottom-0 h-1.5 cursor-ns-resize hover:bg-[#3B82F6]/40 transition-colors"
              />
            </div>
          ))}
        </div>

        {/* Horizontally scrollable ruler + tracks */}
        <div
          ref={scrollRef}
          className="flex-1 min-w-0 overflow-x-auto overflow-y-auto bg-[#0E0F12]"
        >
          <div style={{ width: totalWidthPx }} className="relative min-w-full">
            {/* Time ruler */}
            <div
              style={{ height: RULER_HEIGHT }}
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              className="sticky top-0 z-20 bg-[#14161B] border-b border-[#252932] cursor-ew-resize"
            >
              {rulerTicks.map(({ sec, isMajor }) => {
                const left = sec * pxPerSec;
                return (
                  <div
                    key={sec}
                    style={{ left }}
                    className="absolute top-0 bottom-0 pointer-events-none"
                  >
                    <div
                      className={`w-px absolute bottom-0 ${
                        isMajor ? 'h-3 bg-[#4E5563]' : 'h-1.5 bg-[#2C313C]'
                      }`}
                    />
                    {isMajor && (
                      <span className="absolute top-1 left-1 text-[10.5px] font-mono-tabular text-[#858D9D] whitespace-nowrap">
                        {formatRulerTick(
                          secondsToTicks(sec),
                          showFrameLabels,
                          project.settings.frameRate
                        )}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Track lanes */}
            <div ref={lanesRef} className="relative">
              {sortedTracks.map((track) => {
                const items = project.timeline.items.filter((i) => i.trackId === track.id);
                const isDropTarget = dropTrackId === track.id;

                return (
                  <div
                    key={track.id}
                    style={{ height: track.heightPx }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dropTrackId !== track.id) setDropTrackId(track.id);
                    }}
                    onDragLeave={() => setDropTrackId(null)}
                    onDrop={(e) => handleTrackDrop(e, track.id)}
                    onClick={() => setSelection({ kind: 'project' })}
                    className={`relative border-b border-[#1D2027] transition-colors ${
                      isDropTarget ? 'bg-[#1A2433]' : track.kind === 'audio' ? 'bg-[#0C0E11]' : 'bg-[#0F1115]'
                    }`}
                  >
                    {items.map((clip) => {
                      const sourceMedia = clip.sourceMediaId
                        ? mediaMap.get(clip.sourceMediaId)
                        : undefined;
                      const isMissing = sourceMedia?.availability === 'missing';
                      const isSelected = selectedClipId === clip.id;
                      const leftPx = ticksToSeconds(clip.startTicks) * pxPerSec;
                      const widthPx = Math.max(12, ticksToSeconds(clip.durationTicks) * pxPerSec);

                      return (
                        <div
                          key={clip.id}
                          style={{ left: leftPx, width: widthPx }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelection({ kind: 'clip', clipId: clip.id });
                          }}
                          onPointerDown={(e) => handleClipPointerDown(e, clip, 'move')}
                          className={`group absolute top-1.5 bottom-1.5 rounded border overflow-hidden flex items-center cursor-grab active:cursor-grabbing transition-shadow ${clipColorClasses(
                            clip,
                            isMissing,
                            isSelected
                          )} ${clip.enabled ? '' : 'opacity-45'} ${
                            clip.locked ? 'cursor-not-allowed' : ''
                          }`}
                        >
                          {/* Left trim handle */}
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, 'trim-left')}
                            title="Drag to trim clip start"
                            className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/25 z-10"
                          />

                          {/* Clip label */}
                          <div className="px-2.5 min-w-0 flex items-center gap-1.5 pointer-events-none">
                            {isMissing && <AlertTriangle className="w-3 h-3 shrink-0" />}
                            <span className="text-[11.5px] font-medium truncate">
                              {clip.name}
                            </span>
                            {widthPx > 120 && (
                              <span className="text-[10.5px] opacity-70 font-mono-tabular shrink-0">
                                {formatShortDuration(clip.durationTicks)}
                              </span>
                            )}
                          </div>

                          {/* Right trim handle */}
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, 'trim-right')}
                            title="Drag to trim clip end"
                            className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/25 z-10"
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Playhead vertical line */}
              <div
                style={{ transform: `translateX(${playheadX}px)` }}
                className="pointer-events-none absolute -top-7 bottom-0 left-0 z-30 w-px bg-[#3B82F6]"
              >
                <div className="w-2.5 h-2.5 -ml-[4.5px] bg-[#3B82F6] rotate-45 -mt-0.5 rounded-[1px]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
