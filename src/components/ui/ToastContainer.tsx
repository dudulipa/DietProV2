import { createPortal } from 'react-dom';
import { dismissToast, useToasts } from '@/hooks/useToast';

export function ToastContainer() {
  const { toasts, hosts } = useToasts();
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center md:bottom-6"
    >
      {toasts.map(({ id, message, action }) => (
        <div
          key={id}
          className="pointer-events-auto flex min-h-12 max-w-md animate-dialog-in items-center gap-2 rounded-xl border border-border-strong bg-bg-elevated py-1 pr-1.5 pl-4 text-sm shadow-lg shadow-black/40"
        >
          <span className="py-2 pr-2">{message}</span>
          {action && (
            <button
              type="button"
              className="min-h-11 rounded-lg px-3 font-semibold text-accent-primary hover:bg-border-subtle"
              onClick={() => {
                action.onClick();
                dismissToast(id);
              }}
            >
              {action.label}
            </button>
          )}
        </div>
      ))}
    </div>,
    hosts.at(-1) ?? document.body,
  );
}
