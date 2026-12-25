import { X } from 'lucide-react';
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';
import { pushToastHost } from '@/hooks/useToast';
import { cx } from '@/utils/cx';
import { IconButton } from './Button';

interface ModalProps {
  title: string;
  onClose: () => void;
  /** Fica fixo abaixo do conteúdo rolável. */
  footer?: ReactNode;
  /** Altura cheia: para listas e buscas, onde o conteúdo muda de tamanho enquanto se digita. */
  tall?: boolean;
  wide?: boolean;
  children: ReactNode;
}

/**
 * Bottom sheet no mobile, diálogo central no desktop. O <dialog> nativo já resolve
 * foco preso, Esc, empilhamento e o conteúdo inerte por trás.
 */
export function Modal({ title, onClose, footer, tall, wide, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    (dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog).focus();
    const releaseHost = pushToastHost(dialog);
    return () => {
      releaseHost();
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cx(
        'fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none flex-col overflow-hidden border border-border-subtle bg-bg-surface p-0 text-text-primary outline-none open:flex',
        'animate-sheet-in rounded-t-2xl border-b-0',
        'md:inset-0 md:m-auto md:animate-dialog-in md:rounded-2xl md:border-b',
        wide ? 'md:max-w-2xl' : 'md:max-w-lg',
        tall ? 'h-[92dvh] max-h-none md:h-[min(46rem,88dvh)]' : 'h-fit max-h-[92dvh] md:max-h-[88dvh]',
      )}
    >
      <div aria-hidden className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-border-strong md:hidden" />
      <header className="flex shrink-0 items-center justify-between gap-3 py-1.5 pr-2 pl-4 md:py-3 md:pr-3 md:pl-6">
        <h2 id={titleId} className="min-w-0 truncate text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <IconButton icon={X} label="Fechar" onClick={onClose} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 md:px-6">{children}</div>
      {footer && (
        <footer className="flex shrink-0 gap-2 border-t border-border-subtle px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6 md:pb-4">
          {footer}
        </footer>
      )}
    </dialog>
  );
}
