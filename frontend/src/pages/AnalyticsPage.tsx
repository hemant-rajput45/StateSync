import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, BarChart3, Cloud, FileClock, FolderKanban, RefreshCw, ShieldCheck, Wifi } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { relativeTime } from '../lib/dateUtils';
import { ActivityTrendChart, RecoveryBars, SyncBreakdown, WorkflowDistributionChart, type ActivityPoint } from '../components/AnalyticsCharts';
import { statesyncDb, type LocalStateSnapshot, type SyncQueueEntry } from '../db/statesyncDb';
import { extractErrorMessage } from '../lib/errorUtils';
import { analyticsService, type ServerAnalyticsSummary } from '../services/analyticsService';
import { workspaceService } from '../services/workspaceService';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import type { WorkflowStage, Workspace } from '../types/workspace';
import type { ConflictRecord } from '../types/state';

type Range = '7d' | '30d' | 'all';
const EMPTY_STAGES: Record<WorkflowStage, number> = { DRAFT: 0, IN_PROGRESS: 0, REVIEW: 0, COMPLETED: 0 };

export function AnalyticsPage() {
  const online = useNetworkStatus();
  const [range, setRange] = useState<Range>('30d');
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null);
  const [snapshots, setSnapshots] = useState<LocalStateSnapshot[]>([]);
  const [queue, setQueue] = useState<SyncQueueEntry[]>([]);
  const [openConflicts, setOpenConflicts] = useState(0);
  const [server, setServer] = useState<ServerAnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError(null); setServerError(null);
    const [workspaceResult, allSnapshots, allQueue, allConflicts, summaryResult] = await Promise.allSettled([
      workspaceService.list(),
      statesyncDb.stateSnapshots.toArray(),
      statesyncDb.syncQueue.toArray(),
      statesyncDb.conflicts.toArray(),
      analyticsService.getSummary(),
    ]);
    if (workspaceResult.status === 'fulfilled') {
      const ownedWorkspaces = workspaceResult.value;
      setWorkspaces(ownedWorkspaces);
      const ownedIds = new Set(ownedWorkspaces.map((workspace) => workspace.id));
      if (allSnapshots.status === 'fulfilled') setSnapshots(allSnapshots.value.filter((item) => ownedIds.has(item.workspaceId)));
      else setError('Local recovery snapshots could not be read.');
      if (allQueue.status === 'fulfilled') setQueue(allQueue.value.filter((item) => ownedIds.has(item.entityId)));
      else setError('The local sync queue could not be read.');
      if (allConflicts.status === 'fulfilled') setOpenConflicts(allConflicts.value.filter((item: ConflictRecord) => ownedIds.has(item.workspaceId) && item.status === 'OPEN').length);
      else setError('Local conflict data could not be read.');
    } else {
      setWorkspaces(null);
      setError(`${extractErrorMessage(workspaceResult.reason, 'Workspaces could not be loaded')}. Local metrics are hidden until workspace ownership can be verified.`);
      setSnapshots([]); setQueue([]);
    }
    if (summaryResult.status === 'fulfilled') setServer(summaryResult.value);
    else { setServer(null); setServerError(extractErrorMessage(summaryResult.reason, 'Server version analytics are unavailable')); }
    setLoading(false);
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => { void load(false); }, 0); return () => window.clearTimeout(timer); }, [load]);

  const stageCounts = useMemo(() => {
    const counts = { ...EMPTY_STAGES };
    workspaces?.forEach((workspace) => { counts[workspace.workflowStage] += 1; });
    return counts;
  }, [workspaces]);
  const activityPoints = useMemo(() => createActivityPoints(range, snapshots, workspaces ?? []), [range, snapshots, workspaces]);
  const active = workspaces?.filter((workspace) => workspace.workflowStage !== 'COMPLETED').length ?? 0;
  const completed = stageCounts.COMPLETED;
  const failedQueueEntries = queue.filter((entry) => entry.retryCount > 0).length;
  const hasWorkspaceData = workspaces !== null;

  return <AppShell>
    <div className="page-heading analytics-heading"><div><div className="eyebrow"><BarChart3 size={12} /> WORKSPACE INSIGHTS</div><h1>Analytics</h1><p>Real workspace, recovery, and sync data from your account and this device.</p></div><div className="analytics-heading-actions"><label className="range-select-label">Activity range<select value={range} onChange={(event) => setRange(event.target.value as Range)} aria-label="Activity date range"><option value="7d">7 days</option><option value="30d">30 days</option><option value="all">All time</option></select></label><button type="button" className="secondary-button" onClick={() => void load()} disabled={loading}><RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh</button></div></div>
    {error && <div className="error-banner" role="alert"><AlertCircle size={14} />{error}</div>}
    {loading && !hasWorkspaceData ? <div className="analytics-skeleton-grid" aria-label="Loading analytics">{Array.from({ length: 7 }, (_, index) => <div className="panel analytics-skeleton" key={index}><span /><i /><b /></div>)}</div> : <>
      <section className="analytics-kpi-grid" aria-label="Workspace overview">
        <MetricCard icon={<FolderKanban size={16} />} label="Total workspaces" value={hasWorkspaceData ? String(workspaces.length) : '—'} tone="violet" source="Server" />
        <MetricCard icon={<Activity size={16} />} label="Active" value={hasWorkspaceData ? String(active) : '—'} tone="blue" source="Server" />
        <MetricCard icon={<ShieldCheck size={16} />} label="Completed" value={hasWorkspaceData ? String(completed) : '—'} tone="green" source="Server" />
        <MetricCard icon={<FileClock size={16} />} label="Local recovery points" value={hasWorkspaceData ? String(snapshots.length) : '—'} tone="amber" source="This device" />
        <MetricCard icon={<AlertCircle size={16} />} label="Open conflicts" value={hasWorkspaceData ? String(openConflicts) : '—'} tone="blue" source="This device" />
      </section>

      <section className="analytics-chart-grid">
        <article className="panel analytics-card"><ChartHeading icon={<FolderKanban size={15} />} title="Workflow distribution" subtitle="Current stage for each server workspace" /><WorkflowDistributionChart counts={stageCounts} /></article>
        <article className="panel analytics-card"><ChartHeading icon={<Activity size={15} />} title="Workspace activity" subtitle={range === 'all' ? 'Local snapshot captures and current server update timestamps, grouped by month' : 'Local snapshot captures and current server update timestamps, grouped by day'} /><ActivityTrendChart points={activityPoints} /></article>
        <article className="panel analytics-card"><ChartHeading icon={<FileClock size={15} />} title="Recovery inventory" subtitle="On-device restore points and current server state" />{serverError && <div className="analytics-inline-warning"><AlertCircle size={13} />{serverError}</div>}<RecoveryBars localSnapshots={snapshots.length} serverSnapshots={server?.serverSnapshotCount ?? 0} serverSaves={server?.confirmedServerSaves ?? 0} /><div className="analytics-source-note">Local snapshots are stored on this device. Server snapshots are the latest saved state per workspace.</div></article>
        <article className="panel analytics-card"><ChartHeading icon={<Cloud size={15} />} title="Sync health" subtitle={online ? 'Device is online' : 'Device is offline'} />{serverError && <div className="analytics-inline-warning"><AlertCircle size={13} />Confirmed saves require the server connection.</div>}<SyncBreakdown synced={server?.confirmedServerSaves ?? 0} pending={queue.length} failed={failedQueueEntries} /><div className="analytics-source-note">Pending and retried entries are local queue items scoped to your server workspaces.</div></article>
      </section>
      <section className="panel analytics-activity">
        <ChartHeading icon={<Activity size={15} />} title="Recent workspace activity" subtitle="Latest updates across your account" />
        {hasWorkspaceData && workspaces.length > 0 ? <div className="analytics-activity-list">{[...workspaces].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 6).map((workspace) => <Link key={workspace.id} to={`/workspaces/${workspace.id}`} className="analytics-activity-row"><span className="analytics-activity-marker"><FolderKanban size={13} /></span><span className="analytics-activity-copy"><b>{workspace.name}</b><small>{workspace.workflowStage.replace('_', ' ').toLowerCase()} · v{workspace.currentVersion}</small></span><time>{relativeTime(workspace.updatedAt)}</time></Link>)}</div> : <div className="chart-empty">{hasWorkspaceData ? 'No workspace activity to show yet.' : 'Activity is unavailable while workspace data cannot be verified.'}</div>}
      </section>
      <section className="panel analytics-data-note"><Wifi size={15} /><p><b>Data sources</b> Workspace totals and workflow stages come from the account API. Snapshot and queue totals come from IndexedDB on this device. The server retains only the latest state per workspace, so daily historical server saves are not available; activity dates use local captures and each workspace’s latest update timestamp.</p></section>
    </>}
  </AppShell>;
}

function MetricCard({ icon, label, value, tone, source }: { icon: React.ReactNode; label: string; value: string; tone: string; source: string }) {
  return <article className="panel analytics-metric"><span className={`stat-icon ${tone}`}>{icon}</span><div><span>{label}</span><b>{value}</b><small>{source}</small></div></article>;
}

function ChartHeading({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return <div className="analytics-chart-heading"><span>{icon}</span><div><h2>{title}</h2><p>{subtitle}</p></div></div>;
}

function createActivityPoints(range: Range, snapshots: LocalStateSnapshot[], workspaces: Workspace[]): ActivityPoint[] {
  const events = [
    ...snapshots.map((item) => ({ at: item.capturedAt, type: 'snapshots' as const })),
    ...workspaces.map((item) => ({ at: item.updatedAt, type: 'updates' as const })),
  ].filter((event) => Number.isFinite(Date.parse(event.at)));
  if (!events.length) return [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (range === 'all') {
    const earliest = new Date(Math.min(...events.map((event) => Date.parse(event.at))));
    earliest.setDate(1); earliest.setHours(0, 0, 0, 0);
    const buckets: ActivityPoint[] = [];
    const cursor = new Date(earliest);
    while (cursor <= today) {
      buckets.push({ label: cursor.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }), snapshots: 0, updates: 0 });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    events.forEach((event) => { const at = new Date(event.at); const index = buckets.findIndex((point) => point.label === at.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })); if (index >= 0) buckets[index][event.type] += 1; });
    return buckets;
  }
  const days = range === '7d' ? 7 : 30;
  const start = new Date(today); start.setDate(start.getDate() - days + 1);
  const buckets = Array.from({ length: days }, (_, index) => { const date = new Date(start); date.setDate(start.getDate() + index); return { date, point: { label: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), snapshots: 0, updates: 0 } }; });
  events.forEach((event) => { const at = new Date(event.at); at.setHours(0, 0, 0, 0); const index = Math.floor((at.getTime() - start.getTime()) / 86400000); if (index >= 0 && index < buckets.length) buckets[index].point[event.type] += 1; });
  return buckets.map(({ point }) => point);
}
