import { RotateCcw, Trash2 } from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

export function RecoveryBanner() {
  const draft = useEditorStore((s) => s.recoveryDraft);
  const restoreRecovery = useEditorStore((s) => s.restoreRecovery);
  const discardRecovery = useEditorStore((s) => s.discardRecovery);

  if (!draft) return null;

  const formattedTime = new Date(draft.savedAt).toLocaleString();

  return (
    <div className="shrink-0 flex items-center justify-between gap-4 px-4 py-2 bg-[#1D1A12] border-b border-[#594420] text-[12px]">
      <div className="flex items-center gap-2 min-w-0 text-[#E5C992]">
        <span className="font-medium text-[#F2D59B] whitespace-nowrap">
          Unsaved recovery draft found
        </span>
        <span aria-hidden="true" className="text-[#8E7342]">
          ·
        </span>
        <span className="truncate">
          {draft.project.metadata.name} ({formattedTime})
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void restoreRecovery()}
          className="flex items-center gap-1.5 h-7 px-2.5 rounded bg-[#3B82F6] text-white hover:bg-[#2563EB] font-medium whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Recover</span>
        </button>
        <button
          type="button"
          onClick={() => void discardRecovery()}
          className="flex items-center gap-1 h-7 px-2 rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] whitespace-nowrap"
        >
          <Trash2 className="w-3 h-3" />
          <span>Discard</span>
        </button>
      </div>
    </div>
  );
}
