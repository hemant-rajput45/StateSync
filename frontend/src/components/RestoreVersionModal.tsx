import { useState } from 'react';
import {
  AlertTriangle, Check, Cloud, FileClock, LoaderCircle, RefreshCw, X,
} from 'lucide-react';
import { relativeTime } from '../lib/dateUtils';
import { extractErrorMessage } from '../lib/errorUtils';
import { restoreVersion, type VersionHistoryEntry } from '../services/versionHistoryService';

interface RestoreVersionModalProps {
  workspaceId: string;
  entry: VersionHistoryEntry;
  onClose: () => void;
  onRestored: () => void;
}

function formatStage(stage: string): string {
  return (stage || 'DRAFT').replace(/_/g, ' ').toLowerCase();
}

function wordCount(content: string): number {
  return content.trim() ? content.trim().split(/\s+/).length : 0;
}

export function RestoreVersionModal({ workspaceId, entry, onClose, onRestored }: RestoreVersionModalProps) {
  const [confirming, setConfirming] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isServer = entry.kind === 'server';

  const handleRestore = async () => {
    setRestoring(true);
    setError(null);
    try {
      await restoreVersion(workspaceId, entry);
      onRestored();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to restore this version'));
      setRestoring(false);
      setConfirming(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl">
        <div className="modal-divider flex items-start justify-between gap-4 border-b p-5">
          <div className="flex items-center gap-2.5">
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${isServer ? 'modal-badge-server' : 'modal-badge-local'}`}>
              {isServer ? <Cloud size={16} /> : <FileClock size={16} />}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="modal-title text-base font-semibold">Version preview</h2>
                <span className={`modal-badge ${isServer ? 'modal-badge-server' : 'modal-badge-local'}`}>
                  {isServer ? 'SERVER' : 'LOCAL'}
                </span>
              </div>
              <p className="modal-muted mt-0.5 text-xs">
                Review this snapshot before deciding to restore it.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={restoring} aria-label="Close preview" className="modal-button-secondary rounded-lg p-1.5 disabled:opacity-50">
            <X size={15} />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          {error && (
            <div className="modal-danger mb-4 rounded-lg px-3.5 py-2.5 text-sm">
              {error}
            </div>
          )}

          <dl className="modal-muted grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-3">
            <div>
              <dt>Version</dt>
              <dd className="modal-value mt-0.5 font-medium">{entry.version != null ? `v${entry.version}` : 'Local only'}</dd>
            </div>
            <div>
              <dt>Captured</dt>
              <dd className="modal-value mt-0.5 font-medium">{relativeTime(entry.capturedAt)}</dd>
            </div>
            <div>
              <dt>Full timestamp</dt>
              <dd className="modal-value mt-0.5 font-medium">{new Date(entry.capturedAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt>Workflow stage</dt>
              <dd className="modal-value mt-0.5 font-medium">{formatStage(entry.workflowStage)}</dd>
            </div>
            <div>
              <dt>Tab</dt>
              <dd className="modal-value mt-0.5 font-medium">{entry.selectedTab || 'overview'}</dd>
            </div>
            <div>
              <dt>Scroll position</dt>
              <dd className="modal-value mt-0.5 font-medium">{entry.scrollY}px</dd>
            </div>
          </dl>

          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="modal-muted text-xs">Content</span>
              <span className="modal-muted text-[11px]">
                {wordCount(entry.content)} words · {entry.content.length} characters
              </span>
            </div>
            <div className="modal-code max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg p-3 text-sm leading-relaxed">
              {entry.content || '(empty)'}
            </div>
          </div>

          {confirming && (
            <div className="modal-warning mt-5 rounded-xl p-4">
              <div className="flex items-center gap-2">
                <AlertTriangle size={15} />
                <span className="text-sm font-semibold">Restore this version?</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed">
                This will replace your current workspace editor with the selected snapshot.
                StateSync will save a copy of your current state first, so you can always
                undo this change from the version history.
              </p>
            </div>
          )}
        </div>

        <div className="modal-divider flex items-center justify-end gap-3 border-t p-4">
          {confirming ? (
            <>
              <button
                type="button"
                disabled={restoring}
                onClick={() => setConfirming(false)}
                className="modal-button-secondary rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
              >
                Go back
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => void handleRestore()}
                className="modal-button-warning inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                {restoring ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
                {restoring ? 'Restoring…' : 'Confirm restore'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="modal-button-secondary rounded-lg px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="modal-button-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
              >
                <RefreshCw size={15} />
                Restore this version
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
