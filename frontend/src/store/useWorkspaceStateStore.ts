import { create } from 'zustand';
import type { CapturedSnapshot } from '../types/state';

interface WorkspaceStateStore {
  workspaceId: string | null;
  selectedTab: string;
  scrollY: number;
  content: string;
  workflowStage: string;
  isRestoring: boolean;
  hydrated: boolean;
  lastSavedAt: string | null;
  serverVersion: number | null;

  beginRestore: (workspaceId: string) => void;
  hydrate: (snapshot: CapturedSnapshot) => void;
  finishRestore: () => void;
  setSelectedTab: (selectedTab: string) => void;
  setScrollY: (scrollY: number) => void;
  setContent: (content: string) => void;
  setWorkflowStage: (workflowStage: string) => void;
  setServerVersion: (serverVersion: number | null) => void;
  markSaved: (at: string) => void;
  reset: () => void;
}

const initialState = {
  workspaceId: null,
  selectedTab: 'overview',
  scrollY: 0,
  content: '',
  workflowStage: 'DRAFT',
  isRestoring: false,
  hydrated: false,
  lastSavedAt: null,
  serverVersion: null,
};

export const useWorkspaceStateStore = create<WorkspaceStateStore>((set) => ({
  ...initialState,

  beginRestore: (workspaceId) =>
    set({
      workspaceId,
      selectedTab: 'overview',
      scrollY: 0,
      content: '',
      workflowStage: 'DRAFT',
      isRestoring: true,
      hydrated: false,
      lastSavedAt: null,
      serverVersion: null,
    }),

  hydrate: (snapshot) =>
    set({
      selectedTab: snapshot.selectedTab,
      scrollY: snapshot.scrollY,
      content: snapshot.content,
      workflowStage: snapshot.workflowStage,
      lastSavedAt: snapshot.capturedAt,
      hydrated: true,
    }),

  finishRestore: () => set({ isRestoring: false }),

  setSelectedTab: (selectedTab) => set({ selectedTab }),
  setScrollY: (scrollY) => set({ scrollY }),
  setContent: (content) => set({ content }),
  setWorkflowStage: (workflowStage) => set({ workflowStage }),
  setServerVersion: (serverVersion) => set({ serverVersion }),
  markSaved: (lastSavedAt) => set({ lastSavedAt }),
  reset: () => set({ ...initialState }),
}));
