import type { LucideIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';

export interface QuickAction {
  label: string;
  description: string;
  icon: LucideIcon;
  onSelect: () => void;
}

export function QuickActionSheet({ actions, onClose }: { actions: QuickAction[]; onClose: () => void }) {
  return (
    <Modal title="Registro rápido" onClose={onClose}>
      <ul className="-mx-2 grid gap-1">
        {actions.map(({ label, description, icon: Icon, onSelect }) => (
          <li key={label}>
            <button
              type="button"
              onClick={onSelect}
              className="flex min-h-14 w-full items-center gap-3.5 rounded-xl px-2 text-left transition-colors duration-150 hover:bg-bg-elevated"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-border-subtle bg-bg-elevated text-accent-primary">
                <Icon size={20} aria-hidden />
              </span>
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-sm text-text-secondary">{description}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
