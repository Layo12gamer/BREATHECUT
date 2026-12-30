import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

export function ToastStack() {
  const notifications = useEditorStore((s) => s.notifications);
  const dismiss = useEditorStore((s) => s.dismissNotification);

  if (notifications.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {notifications.map((note) => {
        const isError = note.severity === 'error';
        const isWarn = note.severity === 'warning';
        const Icon = isError ? AlertCircle : isWarn ? AlertTriangle : Info;

        return (
          <div
            key={note.id}
            className="pointer-events-auto flex items-start gap-2.5 p-3 rounded-md border shadow-xl"
            style={{
              backgroundColor: isError
                ? 'var(--bc-danger-bg)'
                : isWarn
                  ? 'var(--bc-warn-bg)'
                  : 'var(--bc-bg-panel)',
              borderColor: isError
                ? 'var(--bc-danger-border)'
                : isWarn
                  ? 'var(--bc-warn-border)'
                  : 'var(--bc-border-strong)',
            }}
          >
            <Icon
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{
                color: isError
                  ? 'var(--bc-danger-text)'
                  : isWarn
                    ? 'var(--bc-warn-text)'
                    : 'var(--bc-accent)',
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-medium leading-snug">{note.title}</p>
              <p className="text-[12px] text-[var(--bc-text-secondary)] leading-snug mt-0.5 break-words">
                {note.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dismiss(note.id)}
              aria-label="Cerrar notificación"
              className="shrink-0 h-5 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
