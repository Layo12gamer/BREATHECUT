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
        const borderClass = isError
          ? 'border-[#8C3A42] bg-[#1F1416]'
          : isWarn
            ? 'border-[#73531F] bg-[#1F1A11]'
            : 'border-[#2C313C] bg-[#181B22]';
        const iconColor = isError
          ? 'text-[#F5A3AA]'
          : isWarn
            ? 'text-[#E5B567]'
            : 'text-[#60A5FA]';

        return (
          <div
            key={note.id}
            className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-md border shadow-xl ${borderClass}`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-medium text-[#ECEDF0] leading-snug">{note.title}</p>
              <p className="text-[12px] text-[#A1A7B3] leading-snug mt-0.5 break-words">
                {note.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dismiss(note.id)}
              aria-label="Dismiss message"
              className="shrink-0 h-5 w-5 flex items-center justify-center rounded text-[#6E7585] hover:text-[#ECEDF0] hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
