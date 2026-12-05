import { AlertTriangle, Server, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { countLocalConflicts, deleteLocalConflict, getLocalConflict } from '../db/conflictRepository';
import { extractErrorMessage } from '../lib/errorUtils';
import { stateService } from '../services/stateService';
import { useSyncStore } from '../store/useSyncStore';
import { useWorkspaceStateStore } from '../store/useWorkspaceStateStore';
import type { ConflictRecord, ConflictResolution } from '../types/state';

interface ConflictResolutionModalProps {
  workspaceId: string;
  onResolved: () => void;
}

export function ConflictResolutionModal({ workspaceId, onResolved }: ConflictResolutionModalProps) {
  const [conflict, setConflict] = useState<ConflictRecord | null>(null);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conflictCount = useSyncStore((state) => state.conflictCount);

  useEffect(() => {
    let active = true;
    getLocalConflict(workspaceId).then((c) => {
      if (active) setConflict(c);
    });
    return () => {
      active = false;
    };
  }, [workspaceId, conflictCount]);

  if (!conflict) return null;

  const resolve = async (resolution: ConflictResolution) => {
    setResolving(true);
    setError(null);
    try {
      const resolved = await stateService.resolveConflict(conflict.id, resolution);

      if (resolution === 'KEEP_SERVER') {
        useWorkspaceStateStore.getState().hydrate({
          selectedTab: resolved.serverPayload.selectedTab,
          scrollY: resolved.serverPayload.scrollY,
          content: resolved.serverPayload.content,
          workflowStage: resolved.serverPayload.workflowStage,
          capturedAt: resolved.resolvedAt ?? new Date().toISOString(),
        });
      }

      useWorkspaceStateStore.getState().setServerVersion(
        resolved.resolvedVersion ?? resolved.serverVersion
      );

      await deleteLocalConflict(conflict.id);
      useSyncStore.getState().setConflictCount(await countLocalConflicts());
      setConflict(null);
      onResolved();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to resolve conflict'));
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel w-full max-w-3xl rounded-2xl p-6">
        <div className="flex items-center gap-2">
          <AlertTriangle className="modal-icon-danger h-5 w-5" />
          <h2 className="modal-title text-lg font-semibold">Sync conflict detected</h2>
        </div>
        <p className="modal-muted mt-1 text-sm">
          This workspace changed on another device after your last sync. Choose which version to keep.
        </p>

        {error && (
          <div className="modal-danger mt-4 rounded-lg px-3.5 py-2.5 text-sm">
            {error}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <VersionCard
            icon={<User className="h-4 w-4" />}
            title="My Local Version"
            payload={conflict.clientPayload}
            footer={`Based on version ${conflict.baseVersion}`}
          />
          <VersionCard
            icon={<Server className="h-4 w-4" />}
            title="Server Version"
            payload={conflict.serverPayload}
            footer={`Server version ${conflict.serverVersion}`}
          />
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={resolving}
            onClick={() => void resolve('KEEP_SERVER')}
            className="modal-button-secondary rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Keep Server Version
          </button>
          <button
            type="button"
            disabled={resolving}
            onClick={() => void resolve('KEEP_LOCAL')}
            className="modal-button-primary rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Keep My Local Version
          </button>
        </div>
      </div>
    </div>
  );
}

function VersionCard({
  icon,
  title,
  payload,
  footer,
}: {
  icon: React.ReactNode;
  title: string;
  payload: { selectedTab: string; scrollY: number; content: string; workflowStage: string };
  footer: string;
}) {
  return (
    <div className="modal-card rounded-xl p-4">
      <div className="flex items-center gap-2">
        <span className="modal-icon">{icon}</span>
        <h3 className="modal-title text-sm font-semibold">{title}</h3>
      </div>
      <dl className="modal-muted mt-3 space-y-2 text-xs">
        <div>
          <dt className="font-medium">Tab</dt>
          <dd className="modal-value">{payload.selectedTab}</dd>
        </div>
        <div>
          <dt className="font-medium">Stage</dt>
          <dd className="modal-value">{payload.workflowStage}</dd>
        </div>
        <div>
          <dt className="font-medium">Scroll</dt>
          <dd className="modal-value">{payload.scrollY}</dd>
        </div>
        <div>
          <dt className="font-medium">Content</dt>
          <dd className="modal-code whitespace-pre-wrap rounded-lg p-2">
            {payload.content || '(empty)'}
          </dd>
        </div>
      </dl>
      <p className="modal-muted modal-divider mt-3 border-t pt-2 text-[11px]">{footer}</p>
    </div>
  );
}
