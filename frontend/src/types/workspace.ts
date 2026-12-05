export type WorkflowStage = 'DRAFT' | 'IN_PROGRESS' | 'REVIEW' | 'COMPLETED';

export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  workflowStage: WorkflowStage;
  currentVersion: number;
  lastActiveAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkspacePayload {
  name: string;
  description?: string;
  workflowStage?: WorkflowStage;
}
