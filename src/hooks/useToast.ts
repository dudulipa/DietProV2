import { useSyncExternalStore } from 'react';

export interface Toast {
  id: number;
  message: string;
  action?: { label: string; onClick: () => void };
}

const DURATION_MS = 2500;
const UNDO_DURATION_MS = 5000;

interface ToastState {
  toasts: Toast[];
  /** Diálogos modais deixam o resto da página inerte: o toast precisa morar no diálogo do topo. */
  hosts: HTMLElement[];
}

let state: ToastState = { toasts: [], hosts: [] };
let nextId = 1;
const listeners = new Set<() => void>();

function update(changes: Partial<ToastState>): void {
  state = { ...state, ...changes };
  for (const listener of listeners) listener();
}

export const dismissToast = (id: number): void => update({ toasts: state.toasts.filter((toast) => toast.id !== id) });

export function showToast(message: string, action?: Toast['action']): void {
  const id = nextId++;
  // Só o mais recente: uma pilha de avisos cobriria a navegação no celular.
  update({ toasts: [{ id, message, action }] });
  setTimeout(() => dismissToast(id), action ? UNDO_DURATION_MS : DURATION_MS);
}

export function pushToastHost(host: HTMLElement): () => void {
  update({ hosts: [...state.hosts, host] });
  return () => update({ hosts: state.hosts.filter((item) => item !== host) });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useToasts = (): ToastState => useSyncExternalStore(subscribe, () => state);
