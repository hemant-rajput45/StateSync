import { useEffect, useState } from 'react';
import {
  CircleAlert, Cloud, FileClock, LoaderCircle, RefreshCw,
} from 'lucide-react';
import { listLocalSnapshotsForWorkspace } from '../db/stateRepository';
import { relativeTime } from '../lib/dateUtils';
import { extractErrorMessage } from '../lib/errorUtils';
import { stateService } from '../services/stateService';
import {
  buildContentSummary, mergeVersionHistory, type VersionHistoryEntry,
} from '../services/versionHistoryService';
import { RestoreVersionModal } from './RestoreVersionModal';

interface VersionHistoryPanelProps {
  workspaceId: string;
}

function formatStage(stage: string): string {
  return (stage || 'DRAFT').replace(/_/g, ' ').toLowerCase();
}

export function VersionHistoryPanel({ workspaceId }: VersionHistoryPanelProps) {
  const [entries, setEntries] = useState<VersionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<VersionHistoryEntry | null>(null);

  const load = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const [localSnapshots, serverState] = await Promise.all([
        listLocalSnapshotsForWorkspace(workspaceId),
        stateService.getLatestState(workspaceId).catch(() => null),
      ]);
      setEntries(mergeVersionHistory({ serverState, localSnapshots }));
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load version history'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void Promise.all([
      listLocalSnapshotsForWorkspace(workspaceId),
      stateService.getLatestState(workspaceId).catch(() => null),
    ])
      .then(([localSnapshots, serverState]) => {
        if (active) setEntries(mergeVersionHistory({ serverState, localSnapshots }));
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Unable to load version history'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  return (
    <section className="panel detail-side-card">
      <div className="panel-title">
        <div>
          <h2>Version history</h2>
          <p>Restore any saved point in time.</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Refresh version history"
          onClick={() => void load()}
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {loading ? (
        <div className="loading-panel">
          <LoaderCircle size={16} className="spin" />
          Loading history…
        </div>
      ) : error ? (
        <div className="history-message" role="alert">
          <CircleAlert size={15} />
          <span>{error}</span>
          <button type="button" onClick={() => void load()}>
            Retry
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div className="history-empty">
          <FileClock size={18} />
          <h3>No snapshots yet</h3>
          <p>Open a workspace and make a change. StateSync saves a restore point automatically.</p>
        </div>
      ) : (
        <div className="history-list">
          {entries.map((entry) => (
            <button
              type="button"
              className="history-row"
              key={entry.id}
              onClick={() => setSelected(entry)}
              aria-label={`Preview ${entry.kind === 'server' ? 'server version' : 'local snapshot'}${entry.version != null ? ` v${entry.version}` : ''}`}
            >
              <span className={`history-marker ${entry.kind}`}>
                {entry.kind === 'server' ? <Cloud size={14} /> : <FileClock size={14} />}
              </span>
              <span className="history-copy">
                <span className="history-title">
                  <b>{entry.kind === 'server' ? 'Server version' : 'Local snapshot'}</b>
                  <span className={`history-badge ${entry.kind}`}>
                    {entry.kind === 'server' ? 'SERVER' : 'LOCAL'}
                  </span>
                </span>
                <span className="history-meta">
                  {entry.version != null ? `v${entry.version}` : 'No version'} · {formatStage(entry.workflowStage)} · {relativeTime(entry.capturedAt)}
                </span>
                <span className="history-summary">{buildContentSummary(entry.content)}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="version-note">
        Server versions reflect confirmed API saves. Local restore points are stored on this
        device and remain available offline.
      </div>

      {selected && (
        <RestoreVersionModal
          workspaceId={workspaceId}
          entry={selected}
          onClose={() => setSelected(null)}
          onRestored={() => {
            setSelected(null);
            void load(false);
          }}
        />
      )}
    </section>
  );
}
