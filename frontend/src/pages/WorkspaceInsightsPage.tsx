import { useEffect, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowRight, Check, CircleAlert,
  Cloud, Database, FileClock, FolderKanban, HardDrive, LoaderCircle,
  KeyRound, RefreshCw, ShieldCheck, Smartphone, Wifi, WifiOff,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { statesyncDb, type LocalStateSnapshot, type SyncQueueEntry } from '../db/statesyncDb';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { extractErrorMessage } from '../lib/errorUtils';
import { relativeTime } from '../lib/dateUtils';
import { workspaceService } from '../services/workspaceService';
import { authService } from '../services/authService';
import { useAuthStore } from '../store/useAuthStore';
import { useSyncStore } from '../store/useSyncStore';
import { useToastStore } from '../store/useToastStore';
import type { Workspace } from '../types/workspace';
import type { ConflictRecord } from '../types/state';

type ActivityItem = { id: string; title: string; detail: string; at: string; workspaceId?: string; local?: boolean };

export function ActivityPage() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void Promise.all([workspaceService.list().catch((err) => { if (active) setError(extractErrorMessage(err, 'Unable to load workspace activity')); return []; }), statesyncDb.stateSnapshots.toArray()])
      .then(([workspaces, snapshots]) => {
        if (!active) return;
        const names = new Map(workspaces.map((workspace) => [workspace.id, workspace.name]));
        const workspaceItems: ActivityItem[] = workspaces.map((workspace) => ({ id: `workspace-${workspace.id}`, title: workspace.name, detail: `Workspace updated · ${workspace.workflowStage.replace('_', ' ').toLowerCase()} · version ${workspace.currentVersion}`, at: workspace.updatedAt, workspaceId: workspace.id }));
        const snapshotItems: ActivityItem[] = snapshots.filter((snapshot) => names.has(snapshot.workspaceId)).map((snapshot) => ({ id: `snapshot-${snapshot.id}`, title: names.get(snapshot.workspaceId)!, detail: 'Recovery snapshot stored on this device', at: snapshot.capturedAt, workspaceId: snapshot.workspaceId, local: true }));
        setItems([...workspaceItems, ...snapshotItems].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 40));
      })
      .catch((err) => { if (active) setError(extractErrorMessage(err, 'Unable to load local activity')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <AppShell><div className="page-heading"><div><div className="eyebrow"><Activity size={12} /> TIMELINE</div><h1>Recent activity</h1><p>A clear timeline of your workspace updates and local recovery saves.</p></div></div>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <section className="panel insight-panel"><div className="panel-title"><div><h2>Workspace timeline</h2><p>Entries are sourced from the workspace API and this device’s IndexedDB.</p></div><span className="count-pill">{items.length} events</span></div>
      {loading ? <div className="loading-panel"><LoaderCircle size={18} className="spin" /> Loading activity…</div> : items.length ? <div className="timeline-list">{items.map((item) => <div className="timeline-row" key={item.id}><span className={`timeline-icon ${item.local ? 'local' : ''}`}>{item.local ? <HardDrive size={15} /> : <FolderKanban size={15} />}</span><div className="timeline-copy"><b>{item.title}</b><span>{item.detail}</span></div><time>{relativeTime(item.at)}</time>{item.workspaceId && <Link to={`/workspaces/${item.workspaceId}`} className="timeline-open" aria-label={`Open ${item.title}`}><ArrowRight size={14} /></Link>}</div>)}</div> : <div className="empty-state"><div className="empty-icon"><Activity size={18} /></div><h3>No activity yet</h3><p>Workspace updates and autosaves will appear here as you work.</p></div>}
    </section>
  </AppShell>;
}

export function RecoveryPage() {
  const online = useNetworkStatus();
  const [snapshots, setSnapshots] = useState<LocalStateSnapshot[]>([]);
  const [queue, setQueue] = useState<SyncQueueEntry[]>([]);
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const syncPending = useSyncStore((state) => state.pendingCount);

  const load = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const [localSnapshots, pending, localConflicts, workspaces] = await Promise.all([
        statesyncDb.stateSnapshots.orderBy('capturedAt').reverse().toArray(),
        statesyncDb.syncQueue.orderBy('createdAt').reverse().toArray(),
        statesyncDb.conflicts.orderBy('createdAt').reverse().toArray(),
        workspaceService.list().catch((err) => { setError(extractErrorMessage(err, 'Workspace names are unavailable while the API is offline.')); return [] as Workspace[]; }),
      ]);
      const ownedIds = new Set(workspaces.map((workspace) => workspace.id));
      setSnapshots(localSnapshots.filter((snapshot) => ownedIds.has(snapshot.workspaceId)));
      setQueue(pending.filter((entry) => ownedIds.has(entry.entityId)));
      setConflicts(localConflicts.filter((conflict) => ownedIds.has(conflict.workspaceId)));
      setNames(Object.fromEntries(workspaces.map((workspace) => [workspace.id, workspace.name])));
    } catch (err) { setError(extractErrorMessage(err, 'Unable to inspect local recovery data')); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(false); }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const openConflicts = conflicts.filter((conflict) => conflict.status === 'OPEN').length;

  return <AppShell><div className="page-heading"><div><div className="eyebrow"><ShieldCheck size={12} /> YOUR SAFETY NET</div><h1>Recovery center</h1><p>Inspect local restore points, sync work waiting to upload, and conflicts that need attention.</p></div><button type="button" className="secondary-button" onClick={() => void load()}><RefreshCw size={14} /> Refresh</button></div>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <section className="recovery-summary-grid"><SummaryCard icon={<HardDrive size={17} />} title="Local restore points" value={loading ? '—' : `${snapshots.length}`} caption="Saved in IndexedDB on this device" tone="violet" /><SummaryCard icon={<Cloud size={17} />} title="Waiting to sync" value={loading ? '—' : `${queue.length}`} caption={online ? 'Will upload when sync runs' : 'Held safely until you reconnect'} tone="blue" /><SummaryCard icon={<CircleAlert size={17} />} title="Open conflicts" value={loading ? '—' : `${openConflicts}`} caption={openConflicts ? 'Review and choose a version' : 'No decisions needed'} tone={openConflicts ? 'amber' : 'green'} /></section>
    <section className="recovery-columns"><div className="panel insight-panel"><div className="panel-title"><div><h2>Recent local snapshots</h2><p>Autosaved versions available for same-device recovery.</p></div><Database size={16} className="panel-accent" /></div>{loading ? <div className="loading-panel"><LoaderCircle size={18} className="spin" /> Reading IndexedDB…</div> : snapshots.length ? <div className="recovery-list">{snapshots.slice(0, 12).map((snapshot) => <SnapshotRow key={snapshot.id} snapshot={snapshot} name={names[snapshot.workspaceId] ?? 'Workspace'} />)}</div> : <div className="empty-state compact-empty"><div className="empty-icon"><FileClock size={18} /></div><h3>No local snapshots yet</h3><p>Open a workspace and make a change. StateSync saves a restore point automatically.</p><Link to="/workspaces" className="text-link">Go to workspaces <ArrowRight size={13} /></Link></div>}</div>
      <div className="recovery-side"><section className="panel insight-panel"><div className="panel-title"><div><h2>Sync queue</h2><p>Local changes retained until confirmed.</p></div><span className={`queue-indicator ${online ? 'online' : ''}`}>{online ? <Wifi size={13} /> : <WifiOff size={13} />}{online ? 'Online' : 'Offline'}</span></div>{queue.length ? <div className="queue-list">{queue.slice(0, 6).map((entry) => <div className="queue-row" key={entry.id}><span className="queue-icon"><ArrowDownToLine size={13} /></span><span><b>{names[entry.entityId] ?? 'Workspace update'}</b><small>State update · {relativeTime(entry.createdAt)}</small></span><span className="queue-dot" /></div>)}</div> : <div className="small-empty"><Check size={15} />{syncPending === 0 ? 'Everything is in sync.' : `${syncPending} queued change(s).`}</div>}</section>
      <section className="panel insight-panel"><div className="panel-title"><div><h2>Conflict review</h2><p>Resolve differences between local and server state.</p></div><CircleAlert size={16} className="panel-accent" /></div>{conflicts.filter((conflict) => conflict.status === 'OPEN').length ? <div className="queue-list">{conflicts.filter((conflict) => conflict.status === 'OPEN').map((conflict) => <div className="conflict-row" key={conflict.id}><span className="conflict-copy"><b>{names[conflict.workspaceId] ?? 'Workspace conflict'}</b><small>Server v{conflict.serverVersion} · {relativeTime(conflict.createdAt)}</small></span><Link to={`/workspaces/${conflict.workspaceId}`} className="text-link">Review <ArrowRight size={12} /></Link></div>)}</div> : <div className="small-empty"><ShieldCheck size={15} />No unresolved conflicts.</div>}</section></div>
    </section>
  </AppShell>;
}

export function SettingsPage() {
  const navigate = useNavigate();
  const user = useAuthStoreProfile();
  const online = useNetworkStatus();
  const device = useAuthDevice();
  const localCount = useCountSnapshots();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const logout = useAuthStore((state) => state.logout);
  const pushToast = useToastStore((state) => state.push);
  const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setPasswordError(''); setChangingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      logout(); pushToast('Password changed. Please sign in again.', 'success');
      navigate('/login', { replace: true });
    } catch (error) {
      setPasswordError(extractErrorMessage(error, 'Unable to change your password.'));
    } finally { setChangingPassword(false); }
  };
  return <AppShell><div className="page-heading"><div><div className="eyebrow"><Smartphone size={12} /> PREFERENCES</div><h1>Settings</h1><p>Account and device details for your StateSync session.</p></div></div>
    <div className="settings-grid"><section className="panel settings-panel"><div className="panel-title"><div><h2>Account profile</h2><p>Your signed-in StateSync identity.</p></div><span className="settings-icon"><ShieldCheck size={16} /></span></div><div className="settings-profile"><div className="avatar settings-avatar">{user?.fullName?.slice(0, 1).toUpperCase() ?? 'U'}</div><div><b>{user?.fullName ?? 'User profile unavailable'}</b><span>{user?.email ?? 'Sign in to view account details'}</span></div></div></section>
      <section className="panel settings-panel"><div className="panel-title"><div><h2>This device</h2><p>StateSync keeps an offline copy for recovery.</p></div><span className="settings-icon"><Smartphone size={16} /></span></div><dl className="settings-details"><div><dt>Connection</dt><dd className={online ? 'value-green' : 'value-amber'}>{online ? 'Online' : 'Offline'}</dd></div><div><dt>Local restore points</dt><dd>{localCount}</dd></div><div><dt>Device identifier</dt><dd className="device-id">{device}</dd></div><div><dt>Local storage</dt><dd>IndexedDB</dd></div></dl></section>
      <section className="panel settings-panel"><div className="panel-title"><div><h2>Change password</h2><p>Verify your current password before setting a new one.</p></div><span className="settings-icon"><KeyRound size={16} /></span></div><form className="password-form" onSubmit={(event) => void changePassword(event)}><label>Current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={100} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>{passwordError && <div className="error-banner" role="alert">{passwordError}</div>}<button className="primary-button" type="submit" disabled={changingPassword}>{changingPassword ? <LoaderCircle size={14} className="spin" /> : <KeyRound size={14} />}{changingPassword ? 'Updating…' : 'Update password'}</button></form></section>
      <section className="panel settings-panel settings-wide"><div className="panel-title"><div><h2>Reliability</h2><p>How StateSync protects your session.</p></div></div><div className="reliability-points"><span><Check size={14} /> Changes save on this device automatically</span><span><Check size={14} /> Server sync resumes when connectivity returns</span><span><Check size={14} /> Conflicts stay available for your decision</span></div><Link to="/recovery" className="text-link">View recovery details <ArrowRight size={13} /></Link></section>
    </div>
  </AppShell>;
}

function useAuthStoreProfile() { return useAuthStore((state) => state.user); }
function useAuthDevice() { return useAuthStore((state) => state.deviceIdentifier); }
function useCountSnapshots() { const [count, setCount] = useState(0); useEffect(() => { void statesyncDb.stateSnapshots.count().then(setCount).catch(() => setCount(0)); }, []); return count; }

function SummaryCard({ icon, title, value, caption, tone }: { icon: React.ReactNode; title: string; value: string; caption: string; tone: string }) { return <div className="panel recovery-summary"><span className={`stat-icon ${tone}`}>{icon}</span><div><span>{title}</span><b>{value}</b><small>{caption}</small></div></div>; }
function SnapshotRow({ snapshot, name }: { snapshot: LocalStateSnapshot; name: string }) { return <div className="snapshot-row"><span className="snapshot-icon"><FileClock size={15} /></span><span className="snapshot-copy"><b>{name}</b><small>{snapshot.workflowStage.replace('_', ' ').toLowerCase()} · {snapshot.selectedTab} · {snapshot.content.length} characters</small></span><time>{relativeTime(snapshot.capturedAt)}</time><Link to={`/workspaces/${snapshot.workspaceId}`} aria-label={`Restore ${name}`} className="snapshot-open"><ArrowRight size={14} /></Link></div>; }
