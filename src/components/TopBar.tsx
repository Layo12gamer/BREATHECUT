import { FolderOpen, FilePlus2, Redo2, Save, Undo2, Upload } from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

export function TopBar() {
  const projectName = useEditorStore((s) => s.project.metadata.name);
  const projectFilePath = useEditorStore((s) => s.projectFilePath);
  const isDirty = useEditorStore((s) => s.isDirty);
  const isSaving = useEditorStore((s) => s.isSaving);
  const canUndo = useEditorStore((s) => s.canUndo);
  const canRedo = useEditorStore((s) => s.canRedo);
  const undoLabel = useEditorStore((s) => s.undoLabel);
  const redoLabel = useEditorStore((s) => s.redoLabel);

  const setNewProjectModalOpen = useEditorStore((s) => s.setNewProjectModalOpen);
  const openProject = useEditorStore((s) => s.openProject);
  const saveProject = useEditorStore((s) => s.saveProject);
  const saveProjectAs = useEditorStore((s) => s.saveProjectAs);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const setSelection = useEditorStore((s) => s.setSelection);

  const saveStatusText = isSaving
    ? 'Saving'
    : isDirty
      ? 'Unsaved changes'
      : projectFilePath
        ? 'Saved'
        : 'Not saved';

  return (
    <header className="h-11 shrink-0 flex items-center justify-between gap-4 px-3 bg-[#14161B] border-b border-[#252932] select-none">
      {/* Left: App identity & project file operations */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0 pr-2 border-r border-[#252932]">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-[#3B82F6]"
          >
            <rect x="3" y="4" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
            <path d="M9.5 4V20M14.5 10L17.5 12L14.5 14V10Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          <span className="font-display font-semibold text-[13.5px] tracking-tight text-[#ECEDF0] whitespace-nowrap">
            BreatheCut
          </span>
        </div>

        <nav className="flex items-center gap-1 shrink-0" aria-label="Project file actions">
          <button
            type="button"
            onClick={() => setNewProjectModalOpen(true)}
            title="New project (Ctrl+N)"
            className="flex items-center gap-1.5 h-7 px-2 rounded text-[12px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={() => void openProject()}
            title="Open .bcut project (Ctrl+O)"
            className="flex items-center gap-1.5 h-7 px-2 rounded text-[12px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] transition-colors whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Open</span>
          </button>
          <button
            type="button"
            onClick={() => void saveProjectAs()}
            title="Save project as…"
            className="flex items-center h-7 px-2 rounded text-[12px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] transition-colors whitespace-nowrap shrink-0"
          >
            Save As
          </button>
        </nav>
      </div>

      {/* Center: Active project name & unboxed save status */}
      <button
        type="button"
        onClick={() => setSelection({ kind: 'project' })}
        title={projectFilePath ? `${projectFilePath} — Click to edit project settings` : 'Click to edit project settings'}
        className="hidden sm:flex items-center gap-2 min-w-0 max-w-md px-2 py-1 rounded hover:bg-[#1B1E25] transition-colors"
      >
        <span className="text-[12.5px] font-medium text-[#ECEDF0] truncate">
          {projectName}
        </span>
        <span className="text-[#6E7585] text-[12px]" aria-hidden="true">
          ·
        </span>
        <span
          className={`text-[12px] whitespace-nowrap shrink-0 ${
            isDirty ? 'text-[#E5B567]' : 'text-[#6E7585]'
          }`}
        >
          {saveStatusText}
        </span>
      </button>

      {/* Right: Undo, Redo, Save, Export (honestly disabled in 0.1) */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-[#252932]">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title={canUndo && undoLabel ? `Undo: ${undoLabel} (Ctrl+Z)` : 'Nothing to undo'}
            aria-label="Undo"
            className="h-7 w-7 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] disabled:text-[#454B57] disabled:hover:bg-transparent transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title={canRedo && redoLabel ? `Redo: ${redoLabel} (Ctrl+Y)` : 'Nothing to redo'}
            aria-label="Redo"
            className="h-7 w-7 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] disabled:text-[#454B57] disabled:hover:bg-transparent transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void saveProject()}
          disabled={isSaving}
          title="Save project (Ctrl+S)"
          className="flex items-center gap-1.5 h-7 px-2.5 rounded text-[12px] font-medium bg-[#1B1E25] text-[#ECEDF0] border border-[#2C313C] hover:bg-[#232730] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save</span>
        </button>

        <button
          type="button"
          disabled
          title="Export is unavailable in BreatheCut 0.1. FFmpeg rendering backend integration is planned for a future milestone."
          className="flex items-center gap-1.5 h-7 px-2.5 rounded text-[12px] font-medium bg-[#1B1E25]/60 text-[#6E7585] border border-[#252932] whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
}
