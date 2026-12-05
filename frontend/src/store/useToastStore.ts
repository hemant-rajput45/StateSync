import { create } from 'zustand';

export type ToastKind = 'success' | 'info' | 'error';
export interface ToastMessage { id: number; message: string; kind: ToastKind }

interface ToastState {
  items: ToastMessage[];
  push: (message: string, kind?: ToastKind) => void;
  dismiss: (id: number) => void;
}

let nextId = 0;
let lastMessage = '';
let lastAt = 0;

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: (message, kind = 'info') => {
    const now = Date.now();
    if (message === lastMessage && now - lastAt < 2500) return;
    lastMessage = message; lastAt = now;
    const id = ++nextId;
    set({ items: [...get().items, { id, message, kind }].slice(-4) });
    globalThis.setTimeout(() => get().dismiss(id), 5000);
  },
  dismiss: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));
