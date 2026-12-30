import {
  AlertTriangle,
  Eye,
  EyeOff,
  Link2,
  Lock,
  Plus,
  Scissors,
  Trash2,
  Unlock,
} from 'lucide-react';
import { FRAME_RATE_PRESETS, RESOLUTION_PRESETS } from '../core/project/defaults';
import { formatShortDuration, formatTimecode } from '../core/timeline/timebase';
import { useEditorStore } from '../stores/editorStore';
import { formatAspectRatio, formatFileSize } from '../utils/format';

function InspectorRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-[12px]">
      <span className="text-[#6E7585] shrink-0">{label}</span>
      <span className="text-[#ECEDF0] text-right tabular-nums break-all">{value}</span>
    </div>
  );
}

export function InspectorPanel() {
  const project = useEditorStore((s) => s.project);
  const projectFilePath = useEditorStore((s) => s.projectFilePath);
  const selection = useEditorStore((s) => s.selection);

  const updateProjectSettings = useEditorStore((s) => s.updateProjectSettings);
  const addMediaToTimeline = useEditorStore((s) => s.addMediaToTimeline);
  const relinkMedia = useEditorStore((s) => s.relinkMedia);
  const updateClip = useEditorStore((s) => s.updateClip);
  const removeClip = useEditorStore((s) => s.removeClip);
  const splitClipAtPlayhead = useEditorStore((s) => s.splitClipAtPlayhead);

  const selectedMedia =
    selection.kind === 'media'
      ? project.media.find((m) => m.id === selection.mediaId) ?? null
      : null;

  const selectedClip =
    selection.kind === 'clip'
      ? project.timeline.items.find((i) => i.id === selection.clipId) ?? null
      : null;

  const selectedClipSource =
    selectedClip?.sourceMediaId
      ? project.media.find((m) => m.id === selectedClip.sourceMediaId) ?? null
      : null;

  const currentResPresetId =
    RESOLUTION_PRESETS.find(
      (p) =>
        p.resolution.width === project.settings.resolution.width &&
        p.resolution.height === project.settings.resolution.height
    )?.id ?? 'custom';

  const missingCount = project.media.filter((m) => m.availability === 'missing').length;

  return (
    <aside
      aria-label="Inspector"
      className="w-[280px] shrink-0 flex flex-col bg-[#14161B] border-l border-[#252932] min-h-0"
    >
      <div className="px-3.5 py-2.5 border-b border-[#252932] shrink-0">
        <h2 className="font-display text-[13px] font-semibold text-[#ECEDF0]">
          {selectedClip
            ? 'Clip Inspector'
            : selectedMedia
              ? 'Media Information'
              : 'Project Settings'}
        </h2>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-5">
        {/* Project Settings */}
        {!selectedMedia && !selectedClip && (
          <>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="insp-proj-name"
                  className="block text-[11.5px] font-medium text-[#A1A7B3]"
                >
                  Project Name
                </label>
                <input
                  id="insp-proj-name"
                  type="text"
                  value={project.metadata.name}
                  onChange={(e) => updateProjectSettings({}, e.target.value)}
                  className="w-full h-8 px-2.5 rounded bg-[#0E0F12] border border-[#252932] text-[12.5px] text-[#ECEDF0] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="insp-proj-res"
                  className="block text-[11.5px] font-medium text-[#A1A7B3]"
                >
                  Canvas Resolution
                </label>
                <select
                  id="insp-proj-res"
                  value={currentResPresetId}
                  onChange={(e) => {
                    const preset = RESOLUTION_PRESETS.find((p) => p.id === e.target.value);
                    if (preset) updateProjectSettings({ resolution: preset.resolution });
                  }}
                  className="w-full h-8 px-2 rounded bg-[#0E0F12] border border-[#252932] text-[12px] text-[#ECEDF0] focus:border-[#3B82F6] focus:outline-none"
                >
                  {RESOLUTION_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  {currentResPresetId === 'custom' && (
                    <option value="custom">
                      {project.settings.resolution.width} × {project.settings.resolution.height}
                    </option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="insp-proj-fps"
                  className="block text-[11.5px] font-medium text-[#A1A7B3]"
                >
                  Frame Rate
                </label>
                <select
                  id="insp-proj-fps"
                  value={project.settings.frameRate.label}
                  onChange={(e) => {
                    const fr = FRAME_RATE_PRESETS.find((f) => f.label === e.target.value);
                    if (fr) updateProjectSettings({ frameRate: fr });
                  }}
                  className="w-full h-8 px-2 rounded bg-[#0E0F12] border border-[#252932] text-[12px] text-[#ECEDF0] tabular-nums focus:border-[#3B82F6] focus:outline-none"
                >
                  {FRAME_RATE_PRESETS.map((fr) => (
                    <option key={fr.label} value={fr.label}>
                      {fr.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="insp-proj-sr"
                  className="block text-[11.5px] font-medium text-[#A1A7B3]"
                >
                  Audio Sample Rate
                </label>
                <select
                  id="insp-proj-sr"
                  value={project.settings.audioSampleRate}
                  onChange={(e) =>
                    updateProjectSettings({
                      audioSampleRate: Number(e.target.value) as 44100 | 48000 | 96000,
                    })
                  }
                  className="w-full h-8 px-2 rounded bg-[#0E0F12] border border-[#252932] text-[12px] text-[#ECEDF0] tabular-nums focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value={44100}>44.1 kHz</option>
                  <option value={48000}>48 kHz</option>
                  <option value={96000}>96 kHz</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[#252932]">
              <h3 className="text-[11.5px] font-medium text-[#A1A7B3] mb-2">Summary</h3>
              <div className="divide-y divide-[#1D2027]">
                <InspectorRow
                  label="Aspect ratio"
                  value={formatAspectRatio(
                    project.settings.resolution.width,
                    project.settings.resolution.height
                  )}
                />
                <InspectorRow label="Schema" value={`.bcut v${project.schemaVersion}`} />
                <InspectorRow label="Linked media" value={`${project.media.length}`} />
                <InspectorRow label="Offline media" value={`${missingCount}`} />
                <InspectorRow label="Tracks" value={`${project.timeline.tracks.length}`} />
                <InspectorRow label="Clips" value={`${project.timeline.items.length}`} />
                <InspectorRow
                  label="File location"
                  value={projectFilePath ?? 'Not yet saved'}
                />
              </div>
            </div>
          </>
        )}

        {/* Linked Media Information */}
        {selectedMedia && (
          <>
            <div className="space-y-3">
              {selectedMedia.thumbnailDataUrl && (
                <div className="rounded overflow-hidden border border-[#252932] bg-black">
                  <img
                    src={selectedMedia.thumbnailDataUrl}
                    alt={selectedMedia.displayName}
                    className="w-full h-32 object-contain"
                  />
                </div>
              )}

              <div>
                <p className="text-[13px] font-medium text-[#ECEDF0] break-words leading-snug">
                  {selectedMedia.displayName}
                </p>
                <p className="text-[11.5px] text-[#6E7585] capitalize mt-0.5">
                  {selectedMedia.type} · {selectedMedia.availability}
                </p>
              </div>

              {selectedMedia.availability === 'missing' && (
                <div className="p-2.5 rounded bg-[#1F1416] border border-[#663036] space-y-2">
                  <div className="flex items-start gap-2 text-[11.5px] text-[#F5A3AA]">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      {selectedMedia.availabilityError ??
                        'Source file cannot be found at its original linked path.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void relinkMedia(selectedMedia.id)}
                    className="w-full h-7 flex items-center justify-center gap-1.5 rounded bg-[#3B82F6] text-white text-[12px] font-medium hover:bg-[#2563EB]"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Relink Media</span>
                  </button>
                </div>
              )}

              {selectedMedia.availability === 'unsupported' && selectedMedia.availabilityError && (
                <div className="p-2.5 rounded bg-[#1F1A11] border border-[#73531F] text-[11.5px] text-[#E5B567]">
                  {selectedMedia.availabilityError}
                </div>
              )}

              <button
                type="button"
                onClick={() => addMediaToTimeline(selectedMedia.id)}
                className="w-full h-8 flex items-center justify-center gap-1.5 rounded bg-[#1B1E25] border border-[#2C313C] text-[12px] font-medium text-[#ECEDF0] hover:bg-[#232730] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to Timeline</span>
              </button>
            </div>

            <div className="pt-3 border-t border-[#252932] divide-y divide-[#1D2027]">
              <InspectorRow label="Original path" value={selectedMedia.originalPath} />
              <InspectorRow label="File size" value={formatFileSize(selectedMedia.fileSizeBytes)} />
              {selectedMedia.durationTicks !== null && (
                <InspectorRow
                  label="Duration"
                  value={formatShortDuration(selectedMedia.durationTicks)}
                />
              )}
              {selectedMedia.width !== null && selectedMedia.height !== null && (
                <InspectorRow
                  label="Dimensions"
                  value={`${selectedMedia.width} × ${selectedMedia.height}`}
                />
              )}
              {selectedMedia.frameRate && (
                <InspectorRow
                  label="Frame rate"
                  value={`${(selectedMedia.frameRate.numerator / selectedMedia.frameRate.denominator).toFixed(3).replace(/\.?0+$/, '')} fps`}
                />
              )}
              {selectedMedia.containerInfo && (
                <InspectorRow
                  label="Container"
                  value={`${selectedMedia.containerInfo.format}${selectedMedia.containerInfo.brand ? ` (${selectedMedia.containerInfo.brand})` : ''}`}
                />
              )}
              {selectedMedia.videoInfo?.codec && (
                <InspectorRow label="Video codec" value={selectedMedia.videoInfo.codec} />
              )}
              {selectedMedia.audioInfo?.codec && (
                <InspectorRow label="Audio codec" value={selectedMedia.audioInfo.codec} />
              )}
              {selectedMedia.audioInfo?.sampleRate && (
                <InspectorRow
                  label="Sample rate"
                  value={`${selectedMedia.audioInfo.sampleRate} Hz`}
                />
              )}
              {selectedMedia.audioInfo?.channels && (
                <InspectorRow
                  label="Channels"
                  value={`${selectedMedia.audioInfo.channels}`}
                />
              )}
              <InspectorRow
                label="Proxy"
                value={selectedMedia.proxy.enabled ? selectedMedia.proxy.status : 'Not created'}
              />
            </div>
          </>
        )}

        {/* Selected Timeline Clip */}
        {selectedClip && (
          <>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="insp-clip-name"
                  className="block text-[11.5px] font-medium text-[#A1A7B3]"
                >
                  Clip Name
                </label>
                <input
                  id="insp-clip-name"
                  type="text"
                  value={selectedClip.name}
                  onChange={(e) => updateClip(selectedClip.id, { name: e.target.value })}
                  className="w-full h-8 px-2.5 rounded bg-[#0E0F12] border border-[#252932] text-[12.5px] text-[#ECEDF0] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateClip(
                      selectedClip.id,
                      { enabled: !selectedClip.enabled },
                      selectedClip.enabled ? 'Disable clip' : 'Enable clip'
                    )
                  }
                  className={`flex-1 h-7 flex items-center justify-center gap-1 rounded border text-[11.5px] font-medium transition-colors ${
                    selectedClip.enabled
                      ? 'bg-[#1B1E25] border-[#2C313C] text-[#ECEDF0]'
                      : 'bg-[#111317] border-[#252932] text-[#6E7585]'
                  }`}
                >
                  {selectedClip.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{selectedClip.enabled ? 'Enabled' : 'Hidden'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateClip(
                      selectedClip.id,
                      { locked: !selectedClip.locked },
                      selectedClip.locked ? 'Unlock clip' : 'Lock clip'
                    )
                  }
                  className={`flex-1 h-7 flex items-center justify-center gap-1 rounded border text-[11.5px] font-medium transition-colors ${
                    selectedClip.locked
                      ? 'bg-[#2B2214] border-[#594420] text-[#E5B567]'
                      : 'bg-[#1B1E25] border-[#2C313C] text-[#ECEDF0]'
                  }`}
                >
                  {selectedClip.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{selectedClip.locked ? 'Locked' : 'Unlocked'}</span>
                </button>
              </div>

              {selectedClipSource?.availability === 'missing' && (
                <div className="p-2.5 rounded bg-[#1F1416] border border-[#663036] space-y-2">
                  <p className="text-[11.5px] text-[#F5A3AA]">
                    Linked source media is offline.
                  </p>
                  <button
                    type="button"
                    onClick={() => void relinkMedia(selectedClipSource.id)}
                    className="w-full h-7 flex items-center justify-center gap-1.5 rounded bg-[#3B82F6] text-white text-[12px] font-medium hover:bg-[#2563EB]"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Relink Media</span>
                  </button>
                </div>
              )}

              <div className="divide-y divide-[#1D2027] pt-1">
                <InspectorRow label="Type" value={selectedClip.type} />
                <InspectorRow
                  label="Start"
                  value={formatTimecode(selectedClip.startTicks, project.settings.frameRate)}
                />
                <InspectorRow
                  label="Duration"
                  value={formatTimecode(selectedClip.durationTicks, project.settings.frameRate)}
                />
                <InspectorRow
                  label="Source In"
                  value={formatTimecode(selectedClip.sourceInTicks, project.settings.frameRate)}
                />
                <InspectorRow
                  label="Source Out"
                  value={formatTimecode(selectedClip.sourceOutTicks, project.settings.frameRate)}
                />
              </div>
            </div>

            {selectedClip.type !== 'audio' && (
              <div className="pt-3 border-t border-[#252932] space-y-3">
                <h3 className="text-[11.5px] font-medium text-[#A1A7B3]">Transform</h3>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] text-[#6E7585]">
                    <span>Position X (px)</span>
                    <input
                      type="number"
                      value={selectedClip.transform.x}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          transform: { ...selectedClip.transform, x: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[#0E0F12] border border-[#252932] text-[12px] text-[#ECEDF0] tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-[11px] text-[#6E7585]">
                    <span>Position Y (px)</span>
                    <input
                      type="number"
                      value={selectedClip.transform.y}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          transform: { ...selectedClip.transform, y: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[#0E0F12] border border-[#252932] text-[12px] text-[#ECEDF0] tabular-nums"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-[11px] text-[#6E7585]">
                  <div className="flex justify-between">
                    <span>Scale</span>
                    <span className="text-[#ECEDF0] tabular-nums">
                      {Math.round(selectedClip.transform.scaleX * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="3"
                    step="0.05"
                    value={selectedClip.transform.scaleX}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateClip(selectedClip.id, {
                        transform: { ...selectedClip.transform, scaleX: val, scaleY: val },
                      });
                    }}
                    className="w-full bc-slider"
                  />
                </label>

                <label className="block space-y-1 text-[11px] text-[#6E7585]">
                  <div className="flex justify-between">
                    <span>Rotation</span>
                    <span className="text-[#ECEDF0] tabular-nums">
                      {Math.round(selectedClip.transform.rotationDeg)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    value={selectedClip.transform.rotationDeg}
                    onChange={(e) =>
                      updateClip(selectedClip.id, {
                        transform: {
                          ...selectedClip.transform,
                          rotationDeg: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full bc-slider"
                  />
                </label>

                <label className="block space-y-1 text-[11px] text-[#6E7585]">
                  <div className="flex justify-between">
                    <span>Opacity</span>
                    <span className="text-[#ECEDF0] tabular-nums">
                      {Math.round(selectedClip.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.02"
                    value={selectedClip.opacity}
                    onChange={(e) =>
                      updateClip(selectedClip.id, { opacity: Number(e.target.value) })
                    }
                    className="w-full bc-slider"
                  />
                </label>
              </div>
            )}

            {(selectedClip.type === 'audio' || selectedClip.type === 'video') && (
              <div className="pt-3 border-t border-[#252932] space-y-2.5">
                <h3 className="text-[11.5px] font-medium text-[#A1A7B3]">Audio</h3>
                <label className="block space-y-1 text-[11px] text-[#6E7585]">
                  <div className="flex justify-between">
                    <span>Gain</span>
                    <span className="text-[#ECEDF0] tabular-nums">
                      {selectedClip.audio.gainDb >= 0 ? '+' : ''}
                      {selectedClip.audio.gainDb.toFixed(1)} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-24"
                    max="12"
                    step="0.5"
                    value={selectedClip.audio.gainDb}
                    onChange={(e) =>
                      updateClip(selectedClip.id, {
                        audio: { ...selectedClip.audio, gainDb: Number(e.target.value) },
                      })
                    }
                    className="w-full bc-slider"
                  />
                </label>
              </div>
            )}

            <div className="pt-3 border-t border-[#252932] flex items-center gap-2">
              <button
                type="button"
                onClick={() => splitClipAtPlayhead(selectedClip.id)}
                className="flex-1 h-8 flex items-center justify-center gap-1.5 rounded bg-[#1B1E25] border border-[#2C313C] text-[12px] font-medium text-[#ECEDF0] hover:bg-[#232730]"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Split</span>
              </button>
              <button
                type="button"
                onClick={() => removeClip(selectedClip.id)}
                className="flex-1 h-8 flex items-center justify-center gap-1.5 rounded bg-[#241517] border border-[#663036] text-[12px] font-medium text-[#F5A3AA] hover:bg-[#331B1E]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
