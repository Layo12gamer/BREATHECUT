import { RotateCcw, Trash2 } from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

export function RecoveryBanner() {
  const draft = useEditorStore((s) => s.recoveryDraft);
  const restoreRecovery = useEditorStore((s) => s.restoreRecovery);
  const discardRecovery = useEditorStore((s) => s.discardRecovery);

  if (!draft) return null;

  const formattedTime = new Date(draft.savedAt).toLocaleString('es-ES');

  return (
    <div
      className="shrink-0 flex items-center justify-between gap-4 px-4 py-2 border-b text-[12px]"
      style={{
        backgroundColor: 'var(--bc-warn-bg)',
        borderColor: 'var(--bc-warn-border)',
        color: 'var(--bc-warn-text)',
      }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-medium whitespace-nowrap">Borrador de recuperación disponible</span>
        <span aria-hidden="true">·</span>
        <span className="truncate">
          {draft.project.metadata.name} ({formattedTime})
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void restoreRecovery()}
          className="flex items-center gap-1.5 h-7 px-2.5 rounded text-white font-medium whitespace-nowrap"
          style={{ backgroundColor: 'var(--bc-accent)' }}
        >
          <RotateCcw className="w-3 h-3" />
          <span>Recuperar</span>
        </button>
        <button
          type="button"
          onClick={() => void discardRecovery()}
          className="flex items-center gap-1 h-7 px-2 rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] whitespace-nowrap"
        >
          <Trash2 className="w-3 h-3" />
          <span>Descartar</span>
        </button>
      </div>
    </div>
  );
}
