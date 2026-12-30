import { useMemo, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  Film,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Music,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Type,
  UploadCloud,
} from 'lucide-react';
import { formatShortDuration } from '../core/timeline/timebase';
import { useEditorStore, type LeftPanelTab } from '../stores/editorStore';
import type { MediaReference, MediaType } from '../types/media';

const NAV_TABS: ReadonlyArray<{ id: LeftPanelTab; label: string; icon: typeof Film }> = [
  { id: 'media', label: 'Media', icon: Film },
  { id: 'effects', label: 'Effects', icon: SlidersHorizontal },
  { id: 'transitions', label: 'Transitions', icon: Layers },
  { id: 'text', label: 'Text', icon: Type },
];

function MediaTypeIcon({ type }: { type: MediaType }) {
  if (type === 'audio') return <Music className="w-4 h-4 text-[#6EB5A3]" />;
  if (type === 'image') return <ImageIcon className="w-4 h-4 text-[#A798D6]" />;
  return <Film className="w-4 h-4 text-[#78A6E8]" />;
}

export function LeftPanel() {
  const activeTab = useEditorStore((s) => s.activeLeftTab);
  const setActiveTab = useEditorStore((s) => s.setActiveLeftTab);
  const media = useEditorStore((s) => s.project.media);
  const selection = useEditorStore((s) => s.selection);
  const setSelection = useEditorStore((s) => s.setSelection);
  const importMediaFromDialog = useEditorStore((s) => s.importMediaFromDialog);
  const importMediaFromFiles = useEditorStore((s) => s.importMediaFromFiles);
  const addMediaToTimeline = useEditorStore((s) => s.addMediaToTimeline);
  const relinkMedia = useEditorStore((s) => s.relinkMedia);
  const removeMediaReference = useEditorStore((s) => s.removeMediaReference);

  const [filterType, setFilterType] = useState<'all' | MediaType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  const filteredMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return media.filter((item) => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (q && !item.displayName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [media, filterType, searchQuery]);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void importMediaFromFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleItemDragStart = (e: DragEvent<HTMLDivElement>, item: MediaReference) => {
    e.dataTransfer.setData('application/x-breathecut-media-id', item.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="w-[292px] shrink-0 flex bg-[#14161B] border-r border-[#252932] min-h-0">
      {/* Compact vertical navigation rail */}
      <nav
        aria-label="Workspace tools"
        className="w-[64px] shrink-0 flex flex-col items-center gap-1 py-2 bg-[#111317] border-r border-[#252932]"
      >
        {NAV_TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`w-[52px] py-2 rounded flex flex-col items-center gap-1 transition-colors ${
                active
                  ? 'bg-[#232730] text-[#ECEDF0]'
                  : 'text-[#6E7585] hover:text-[#A1A7B3] hover:bg-[#1B1E25]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10.5px] font-medium leading-none">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active drawer content */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        {activeTab === 'media' && (
          <>
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-[#252932] shrink-0">
              <h2 className="font-display text-[13px] font-semibold text-[#ECEDF0]">
                Media
              </h2>
              <button
                type="button"
                onClick={() => void importMediaFromDialog()}
                className="flex items-center gap-1 h-7 px-2.5 rounded text-[12px] font-medium bg-[#3B82F6] text-white hover:bg-[#2563EB] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
            </div>

            {media.length > 0 && (
              <div className="px-3 pt-2.5 pb-2 space-y-2 border-b border-[#1D2027] shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#6E7585] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter media"
                    className="w-full h-7 pl-8 pr-2.5 rounded bg-[#0E0F12] border border-[#252932] text-[12px] text-[#ECEDF0] placeholder-[#6E7585] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1">
                  {(['all', 'video', 'audio', 'image'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setFilterType(kind)}
                      className={`px-2 py-1 rounded text-[11px] font-medium capitalize transition-colors ${
                        filterType === kind
                          ? 'bg-[#232730] text-[#ECEDF0]'
                          : 'text-[#6E7585] hover:text-[#A1A7B3]'
                      }`}
                    >
                      {kind}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`flex-1 min-h-0 overflow-y-auto p-3 transition-colors ${
                isDragOver ? 'bg-[#1B2433] outline-1 outline-dashed outline-[#3B82F6] -outline-offset-4' : ''
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDragOver) setIsDragOver(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setIsDragOver(false);
                }
              }}
              onDrop={handleDrop}
            >
              {media.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-3">
                  <UploadCloud className="w-7 h-7 text-[#6E7585] mb-3 stroke-[1.5]" />
                  <p className="text-[13px] font-medium text-[#ECEDF0]">
                    No linked media yet
                  </p>
                  <p className="text-[12px] text-[#6E7585] mt-1 leading-relaxed">
                    Import video, audio, or image files, or drop them here. Files stay linked in their original location.
                  </p>
                  <button
                    type="button"
                    onClick={() => void importMediaFromDialog()}
                    className="mt-4 h-8 px-3.5 rounded text-[12px] font-medium bg-[#1B1E25] text-[#ECEDF0] border border-[#2C313C] hover:bg-[#232730] transition-colors"
                  >
                    Choose Files
                  </button>
                </div>
              ) : filteredMedia.length === 0 ? (
                <p className="text-[12px] text-[#6E7585] text-center py-8">
                  No media matches your filter.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {filteredMedia.map((item) => {
                    const selected =
                      selection.kind === 'media' && selection.mediaId === item.id;
                    const isMissing = item.availability === 'missing';
                    const isUnsupported = item.availability === 'unsupported';
                    const isAnalyzing = item.availability === 'analyzing';

                    const metaParts: string[] = [];
                    if (item.width && item.height) {
                      metaParts.push(`${item.width}×${item.height}`);
                    }
                    if (item.durationTicks) {
                      metaParts.push(formatShortDuration(item.durationTicks));
                    }
                    if (item.containerInfo?.format) {
                      metaParts.push(item.containerInfo.format);
                    }

                    return (
                      <div
                        key={item.id}
                        draggable={!isMissing}
                        onDragStart={(e) => handleItemDragStart(e, item)}
                        onClick={() => setSelection({ kind: 'media', mediaId: item.id })}
                        onDoubleClick={() => addMediaToTimeline(item.id)}
                        className={`group rounded-md border p-2 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#1D2430] border-[#3B82F6]/70'
                            : isMissing
                              ? 'bg-[#1E1416] border-[#663036]'
                              : 'bg-[#181A20] border-[#252932] hover:border-[#343A47]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="w-12 h-9 shrink-0 rounded overflow-hidden bg-[#0E0F12] border border-[#252932] flex items-center justify-center">
                            {item.thumbnailDataUrl ? (
                              <img
                                src={item.thumbnailDataUrl}
                                alt={item.displayName}
                                className="w-full h-full object-cover"
                              />
                            ) : isAnalyzing ? (
                              <Loader2 className="w-3.5 h-3.5 text-[#6E7585] animate-spin" />
                            ) : (
                              <MediaTypeIcon type={item.type} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p
                              className="text-[12px] font-medium text-[#ECEDF0] truncate"
                              title={item.displayName}
                            >
                              {item.displayName}
                            </p>

                            <div className="flex items-center flex-wrap gap-x-1.5 text-[11px] text-[#6E7585] tabular-nums mt-0.5">
                              {isAnalyzing && <span>Analyzing</span>}
                              {isMissing && (
                                <span className="inline-flex items-center gap-1 text-[#F5A3AA]">
                                  <AlertTriangle className="w-3 h-3" />
                                  Missing
                                </span>
                              )}
                              {isUnsupported && (
                                <span className="inline-flex items-center gap-1 text-[#E5B567]">
                                  <AlertTriangle className="w-3 h-3" />
                                  Unsupported
                                </span>
                              )}
                              {!isAnalyzing && metaParts.length > 0 && (
                                <span>{metaParts.join(' · ')}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1 mt-2 pt-1.5 border-t border-[#252932]/70">
                          {isMissing ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void relinkMedia(item.id);
                              }}
                              className="flex items-center gap-1 text-[11px] font-medium text-[#F5A3AA] hover:text-white transition-colors"
                            >
                              <Link2 className="w-3 h-3" />
                              <span>Relink file</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                addMediaToTimeline(item.id);
                              }}
                              className="flex items-center gap-1 text-[11px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add to timeline</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeMediaReference(item.id);
                            }}
                            title="Remove from media library"
                            aria-label={`Remove ${item.displayName}`}
                            className="h-5 w-5 flex items-center justify-center rounded text-[#6E7585] hover:text-[#F5A3AA] hover:bg-[#2A1B1E] transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'effects' && (
          <div className="flex-1 flex flex-col">
            <div className="px-3 py-2.5 border-b border-[#252932]">
              <h2 className="font-display text-[13px] font-semibold text-[#ECEDF0]">Effects</h2>
            </div>
            <div className="p-4 space-y-2">
              <p className="text-[12.5px] font-medium text-[#A1A7B3]">
                Scheduled for a future release
              </p>
              <p className="text-[12px] text-[#6E7585] leading-relaxed">
                The effects engine interface is initialized, and the timeline item schema already reserves effect stacks. GPU shader effects are not yet included in BreatheCut 0.1.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'transitions' && (
          <div className="flex-1 flex flex-col">
            <div className="px-3 py-2.5 border-b border-[#252932]">
              <h2 className="font-display text-[13px] font-semibold text-[#ECEDF0]">Transitions</h2>
            </div>
            <div className="p-4 space-y-2">
              <p className="text-[12.5px] font-medium text-[#A1A7B3]">
                Scheduled for a future release
              </p>
              <p className="text-[12px] text-[#6E7585] leading-relaxed">
                Timeline items already support transition references in the `.bcut` schema. Interactive clip transitions will be built on top of the WebGL2 compositor in a later milestone.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'text' && (
          <div className="flex-1 flex flex-col">
            <div className="px-3 py-2.5 border-b border-[#252932]">
              <h2 className="font-display text-[13px] font-semibold text-[#ECEDF0]">Text</h2>
            </div>
            <div className="p-4 space-y-2">
              <p className="text-[12.5px] font-medium text-[#A1A7B3]">
                Scheduled for a future release
              </p>
              <p className="text-[12px] text-[#6E7585] leading-relaxed">
                The hybrid timeline and preview engine already support text layer items (`type: &quot;text&quot;`). A full typography authoring editor is not yet included in BreatheCut 0.1.
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
