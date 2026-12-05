import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight, Check, CircleDot, Clock3, Cloud, FileClock, FolderKanban,
  LoaderCircle, Plus, RefreshCw, Search, ShieldCheck, Sparkles,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { SyncStatusBadge } from '../components/SyncStatusBadge';
import { WorkflowDistributionChart } from '../components/AnalyticsCharts';
import { WorkspaceAssistant } from '../components/WorkspaceAssistant';
import { countPendingSyncEntriesForWorkspace } from '../db/syncQueueRepository';
import { getLatestLocalStateSnapshot } from '../db/stateRepository';
import { statesyncDb } from '../db/statesyncDb';
import { extractErrorMessage } from '../lib/errorUtils';
import { relativeTime } from '../lib/dateUtils';
import { workspaceService } from '../services/workspaceService';
import { useAuthStore } from '../store/useAuthStore';
import { useSyncStore } from '../store/useSyncStore';
import type { WorkflowStage, Workspace } from '../types/workspace';

export function WorkspacesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const listView = searchParams.get('view') === 'list';
  const user = useAuthStore((state) => state.user);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [pendingByWorkspace, setPendingByWorkspace] = useState<Record<string, number>>({});
  const [conflictByWorkspace, setConflictByWorkspace] = useState<Record<string, boolean>>({});
  const [lastSavedByWorkspace, setLastSavedByWorkspace] = useState<Record<string, string>>({});
  const [localSnapshotCount, setLocalSnapshotCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [workflowStage, setWorkflowStage] = useState<WorkflowStage>('DRAFT');
  const [creating, setCreating] = useState(false);
  const pendingTotal = useSyncStore((state) => state.pendingCount);

  const loadWorkspaces = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const list = await workspaceService.list();
      setWorkspaces(list);
      const ownedIds = new Set(list.map((workspace) => workspace.id));
      setLocalSnapshotCount((await statesyncDb.stateSnapshots.toArray()).filter((snapshot) => ownedIds.has(snapshot.workspaceId)).length);
      const [pending, latestSnapshots, conflicts] = await Promise.all([
        Promise.all(list.map(async (workspace) => [workspace.id, await countPendingSyncEntriesForWorkspace(workspace.id)] as const)),
        Promise.all(list.map(async (workspace) => [workspace.id, await getLatestLocalStateSnapshot(workspace.id)] as const)),
        Promise.all(list.map(async (workspace) => [workspace.id, (await statesyncDb.conflicts.where('workspaceId').equals(workspace.id).filter((conflict) => conflict.status === 'OPEN').count()) > 0] as const)),
      ]);
      setPendingByWorkspace(Object.fromEntries(pending));
      setConflictByWorkspace(Object.fromEntries(conflicts));
      setLastSavedByWorkspace(Object.fromEntries(latestSnapshots.flatMap(([id, snapshot]) => snapshot ? [[id, snapshot.capturedAt]] : [])));
    } catch (err) {
      setLocalSnapshotCount(0);
      setError(extractErrorMessage(err, 'Unable to load workspaces'));
    } finally { setLoading(false); }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadWorkspaces(false); }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const filter = searchParams.get('search')?.trim().toLowerCase() ?? '';
  const filtered = useMemo(() => workspaces.filter((workspace) => !filter || `${workspace.name} ${workspace.description ?? ''} ${workspace.workflowStage}`.toLowerCase().includes(filter)), [filter, workspaces]);
  const activeCount = workspaces.filter((workspace) => workspace.workflowStage !== 'COMPLETED').length;
  const completedCount = workspaces.filter((workspace) => workspace.workflowStage === 'COMPLETED').length;
  const recent = [...workspaces].sort((a, b) => new Date(lastSavedByWorkspace[b.id] ?? b.updatedAt).getTime() - new Date(lastSavedByWorkspace[a.id] ?? a.updatedAt).getTime()).slice(0, 4);
  const workflowCounts = useMemo(() => workspaces.reduce<Record<WorkflowStage, number>>((counts, workspace) => { counts[workspace.workflowStage] += 1; return counts; }, { DRAFT: 0, IN_PROGRESS: 0, REVIEW: 0, COMPLETED: 0 }), [workspaces]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault(); setError(null); setCreating(true);
    try {
      const created = await workspaceService.create({ name, description: description.trim() || undefined, workflowStage });
      setWorkspaces((current) => [created, ...current]);
      setName(''); setDescription(''); setWorkflowStage('DRAFT'); setShowCreate(false);
      navigate(`/workspaces/${created.id}`);
    } catch (err) { setError(extractErrorMessage(err, 'Unable to create workspace')); }
    finally { setCreating(false); }
  };

  return <AppShell>
    <div className="page-heading">
      <div><div className="eyebrow"><Sparkles size={12} /> {listView ? 'WORKSPACE LIBRARY' : 'YOUR WORKSPACE'}</div><h1>{listView ? 'All workspaces' : <>Good to see you, {user?.fullName?.split(' ')[0] ?? 'there'}</>}</h1><p>{listView ? 'Browse and resume any of your saved workspaces.' : 'Pick up right where you left off. Your work is always ready.'}</p></div>
      <button type="button" className="primary-button" onClick={() => setShowCreate((open) => !open)}><Plus size={15} /> New workspace</button>
    </div>

    {!listView && <section className="welcome-banner">
      <div className="welcome-copy"><span className="welcome-chip"><span /> AUTO-SAVE IS ACTIVE</span><h2>Your progress, <span>always in sync.</span></h2><p>Every workspace remembers where you left off — even when you don’t.</p><button type="button" className="welcome-cta" onClick={() => setShowCreate(true)}>Create a workspace <ArrowRight size={14} /></button></div>
      <div className="welcome-visual" aria-hidden="true"><div className="orbit orbit-outer" /><div className="orbit orbit-inner" /><div className="orbit-core"><Cloud size={27} /></div><div className="orbit-satellite satellite-one"><Check size={13} /></div><div className="orbit-satellite satellite-two"><FileClock size={13} /></div><div className="orbit-satellite satellite-three"><ShieldCheck size={13} /></div><span className="sparkle sparkle-one">✦</span><span className="sparkle sparkle-two">✧</span></div>
      <div className="welcome-decoration" />
    </section>}

    {error && <div className="error-banner" role="alert">{error}</div>}

    {showCreate && <section id="create-workspace" className="panel create-panel"><div className="panel-title"><div><h2>Create a workspace</h2><p>Start a fresh, automatically saved space.</p></div><button className="icon-button" type="button" aria-label="Close" onClick={() => setShowCreate(false)}>×</button></div><form onSubmit={(event) => void handleCreate(event)} className="create-form"><label>Workspace name<input required minLength={2} maxLength={150} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Product launch plan" /></label><label>Description <span>(optional)</span><input maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What are you working on?" /></label><label>Starting stage<select value={workflowStage} onChange={(event) => setWorkflowStage(event.target.value as WorkflowStage)}><option value="DRAFT">Draft</option><option value="IN_PROGRESS">In progress</option><option value="REVIEW">Review</option><option value="COMPLETED">Completed</option></select></label><button disabled={creating} className="primary-button" type="submit">{creating ? <LoaderCircle size={14} className="spin" /> : <Plus size={14} />}{creating ? 'Creating…' : 'Create workspace'}</button></form></section>}

    {!listView && <section className="stats-grid">
      <StatCard icon={<FolderKanban size={16} />} label="Total workspaces" value={loading ? '—' : workspaces.length.toString()} tone="violet" hint="Across your account" />
      <StatCard icon={<CircleDot size={16} />} label="Active workspaces" value={loading ? '—' : activeCount.toString()} tone="blue" hint="Not marked complete" />
      <StatCard icon={<Check size={16} />} label="Completed" value={loading ? '—' : completedCount.toString()} tone="green" hint="Milestones reached" />
      <StatCard icon={<FileClock size={16} />} label="Saved locally" value={loading ? '—' : localSnapshotCount.toString()} tone="amber" hint={pendingTotal ? `${pendingTotal} waiting to sync` : 'Recovery points available'} />
    </section>}

    {!listView && !loading && <section className="dashboard-insights-grid" aria-label="Dashboard analytics and resume assistant">
      <article className="panel dashboard-insights-panel"><div className="panel-title"><div><div className="eyebrow">ACCOUNT OVERVIEW</div><h2>Workflow distribution</h2><p>Current stages from your workspace account.</p></div><Link to="/analytics" className="text-link">Full analytics <ArrowRight size={13} /></Link></div><WorkflowDistributionChart counts={workflowCounts} /></article>
      {recent[0] ? <WorkspaceAssistant workspaceId={recent[0].id} /> : <article className="panel dashboard-insights-panel assistant-empty"><div className="eyebrow">SMART RESUME</div><h2>AI workspace assistant</h2><p>Create or open a workspace to get a summary, recovery insight, and optional next steps grounded in its saved data.</p><Link to="/analytics" className="text-link">View analytics <ArrowRight size={13} /></Link></article>}
    </section>}

    <section className={listView ? 'workspace-section list-workspace-section' : 'dashboard-columns'}>
      <div className="workspace-section">
        <div className="section-heading"><div><div className="eyebrow">{listView ? 'YOUR SAVED WORK' : 'PICK UP WHERE YOU LEFT OFF'}</div><h2>{filter ? 'Search results' : listView ? 'Workspace library' : 'Your workspaces'} <span className="count-pill">{filtered.length}</span></h2></div><div className="section-actions"><button className="icon-button refresh-button" type="button" onClick={() => void loadWorkspaces()} title="Refresh workspaces"><RefreshCw size={15} className={loading ? 'spin' : ''} /></button>{!listView && <Link to="/workspaces?view=list" className="text-link">View all <ArrowRight size={13} /></Link>}</div></div>
        {loading ? <div className="panel loading-panel"><LoaderCircle size={18} className="spin" /> Loading workspaces...</div> : filtered.length === 0 ? <div className="panel empty-state"><div className="empty-icon"><Search size={18} /></div><h3>{filter ? 'No matching workspaces' : 'Your next idea starts here'}</h3><p>{filter ? 'Try a different search term.' : 'Create a workspace and StateSync will keep your place for next time.'}</p><button type="button" className="secondary-button" onClick={() => { setShowCreate(true); }}> <Plus size={14} /> Create workspace</button></div> : <div className="workspace-grid">{(listView ? filtered : filtered.slice(0, 4)).map((workspace) => <WorkspaceCard key={workspace.id} workspace={workspace} pending={pendingByWorkspace[workspace.id] ?? 0} conflict={conflictByWorkspace[workspace.id] ?? false} lastSavedAt={lastSavedByWorkspace[workspace.id] ?? workspace.updatedAt} onOpen={() => navigate(`/workspaces/${workspace.id}`)} />)}</div>}
        {!listView && !loading && filtered.length > 4 && <Link className="more-workspaces" to="/workspaces?view=list">See all {filtered.length} workspaces <ArrowRight size={13} /></Link>}
      </div>
      {!listView && <aside className="dashboard-rail">
        <section className="panel rail-panel"><div className="panel-title"><div><h2>Recent activity</h2><p>Latest workspace updates</p></div><ActivityMini /></div>{recent.length ? <div className="activity-list">{recent.map((workspace) => <Link to={`/workspaces/${workspace.id}`} key={workspace.id} className="activity-row"><span className="activity-marker"><Clock3 size={13} /></span><span className="activity-copy"><b>{workspace.name}</b><small>{workspace.workflowStage.replace('_', ' ').toLowerCase()} · v{workspace.currentVersion}</small></span><time>{relativeTime(lastSavedByWorkspace[workspace.id] ?? workspace.updatedAt)}</time></Link>)}</div> : <p className="rail-empty">Your workspace updates will appear here.</p>}<Link className="rail-link" to="/activity">View activity <ArrowRight size={13} /></Link></section>
        <section className="recovery-card"><div className="recovery-heading"><span><ShieldCheck size={16} /></span><span>RECOVERY CENTER</span></div><h3>A safety net for every session.</h3><p>Your latest work is stored on this device and resumes when you return.</p><div className="recovery-metrics"><div><b>{localSnapshotCount}</b><span>local snapshots</span></div><div><b>{pendingTotal}</b><span>pending syncs</span></div></div><Link to="/recovery" className="recovery-link">Open recovery center <ArrowRight size={13} /></Link></section>
      </aside>}
    </section>
  </AppShell>;
}

function StatCard({ icon, label, value, tone, hint }: { icon: React.ReactNode; label: string; value: string; tone: string; hint: string }) { return <article className="panel stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><strong>{value}</strong><span>{hint}</span></article>; }

function WorkspaceCard({ workspace, pending, conflict, lastSavedAt, onOpen }: { workspace: Workspace; pending: number; conflict: boolean; lastSavedAt: string; onOpen: () => void }) {
  const stage = workspace.workflowStage;
  return <article className="panel workspace-card"><div className="workspace-card-top"><span className={`workspace-symbol ${stage === 'COMPLETED' ? 'is-done' : ''}`}><FolderKanban size={17} /></span><SyncStatusBadge compact={true} pending={pending} conflict={conflict} /></div><h3>{workspace.name}</h3><p className="workspace-description">{workspace.description || 'A saved workspace, ready whenever you are.'}</p><div className="stage-line"><div className="stage-label"><span>Workflow stage</span><span className={`stage-value ${stage === 'COMPLETED' ? 'done' : ''}`}>{stage.replace('_', ' ')}</span></div></div><div className="workspace-card-foot"><span><Clock3 size={12} /> {relativeTime(lastSavedAt)}</span><span>v{workspace.currentVersion}</span></div><button type="button" onClick={onOpen} className="resume-button">Resume workspace <ArrowRight size={14} /></button></article>;
}
function ActivityMini() { return <span className="activity-mini"><span /></span>; }

