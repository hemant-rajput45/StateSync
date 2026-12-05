import { useEffect, useRef, useState, type UIEvent } from 'react';
import {
  ArrowLeft, Check, CheckCircle2, Clock3, Cloud, FileText,
  LayoutDashboard, LoaderCircle, ShieldCheck, Sparkles,
} from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { relativeTime } from '../lib/dateUtils';
import { ConflictResolutionModal } from '../components/ConflictResolutionModal';
import { SyncStatusBadge } from '../components/SyncStatusBadge';
import { VersionHistoryPanel } from '../components/VersionHistoryPanel';
import { WorkspaceAssistant } from '../components/WorkspaceAssistant';
import { useStateCapture } from '../hooks/useStateCapture';
import { extractErrorMessage } from '../lib/errorUtils';
import { workspaceService } from '../services/workspaceService';
import { useWorkspaceStateStore } from '../store/useWorkspaceStateStore';
import type { WorkflowStage, Workspace } from '../types/workspace';

const STAGES: { value: WorkflowStage; label: string }[] = [
  { value: 'DRAFT', label: 'Draft' }, { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'REVIEW', label: 'Review' }, { value: 'COMPLETED', label: 'Completed' },
];

export function WorkspaceDetailPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const selectedTab = useWorkspaceStateStore((state) => state.selectedTab);
  const content = useWorkspaceStateStore((state) => state.content);
  const workflowStage = useWorkspaceStateStore((state) => state.workflowStage);
  const scrollY = useWorkspaceStateStore((state) => state.scrollY);
  const isRestoring = useWorkspaceStateStore((state) => state.isRestoring);
  const hydrated = useWorkspaceStateStore((state) => state.hydrated);
  const lastSavedAt = useWorkspaceStateStore((state) => state.lastSavedAt);
  const setSelectedTab = useWorkspaceStateStore((state) => state.setSelectedTab);
  const setScrollY = useWorkspaceStateStore((state) => state.setScrollY);
  const setContent = useWorkspaceStateStore((state) => state.setContent);
  const setWorkflowStage = useWorkspaceStateStore((state) => state.setWorkflowStage);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [resolvedWorkspaceId, setResolvedWorkspaceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = resolvedWorkspaceId !== workspaceId;
  const scrollRef = useRef<HTMLDivElement>(null);
  const didRestoreScrollRef = useRef(false);

  useStateCapture(workspaceId ?? '');
  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    workspaceService.getById(workspaceId).then((result) => {
      if (!active) return;
      setWorkspace(result); setError(null); setResolvedWorkspaceId(workspaceId);
    }).catch((err) => {
      if (!active) return;
      setError(extractErrorMessage(err, 'Unable to load workspace')); setResolvedWorkspaceId(workspaceId);
    });
    return () => { active = false; };
  }, [workspaceId]);
  useEffect(() => { didRestoreScrollRef.current = false; }, [workspaceId]);
  useEffect(() => { if (workspace && !hydrated) setWorkflowStage(workspace.workflowStage); }, [workspace, hydrated, setWorkflowStage]);
  useEffect(() => { if (!isRestoring && !didRestoreScrollRef.current) { if (scrollRef.current) scrollRef.current.scrollTop = scrollY; didRestoreScrollRef.current = true; } }, [isRestoring, scrollY]);
  const handleScroll = (event: UIEvent<HTMLDivElement>) => setScrollY(event.currentTarget.scrollTop);

  if (!workspaceId) return <Navigate to="/workspaces" replace />;
  const activeIndex = STAGES.findIndex((stage) => stage.value === workflowStage);
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return <AppShell>
    <div className="detail-breadcrumb"><Link to="/workspaces"><ArrowLeft size={14} /> All workspaces</Link><span>/</span><span>{workspace?.name ?? 'Workspace'}</span></div>
    <div className="detail-heading"><div><div className="eyebrow"><FolderIcon /> WORKSPACE EDITOR</div><h1>{workspace?.name ?? 'Workspace'}</h1><p>{workspace?.description || 'A focused space for work that picks up where you left it.'}</p></div><div className="detail-save-state"><span className="save-time"><span className="save-light" />{lastSavedAt ? `Saved ${relativeTime(lastSavedAt)}` : 'Waiting for first save'}</span><SyncStatusBadge /></div></div>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <div className="detail-layout">
      <section className="detail-main-column">
        <section className="panel workflow-panel"><div className="panel-title"><div><div className="eyebrow"><Sparkles size={11} /> WORKFLOW</div><h2>Your progress</h2></div><span className="stage-badge">{STAGES[activeIndex]?.label ?? workflowStage}</span></div><div className="workflow-track">{STAGES.map((stage, index) => <button type="button" key={stage.value} className={`workflow-step ${index <= activeIndex ? 'complete' : ''} ${index === activeIndex ? 'current' : ''}`} onClick={() => setWorkflowStage(stage.value)} aria-current={index === activeIndex ? 'step' : undefined}><span className="workflow-node">{index < activeIndex ? <Check size={12} /> : index + 1}</span><span>{stage.label}</span></button>)}</div><div className="workflow-explainer"><CheckCircle2 size={13} /> Stage changes are captured automatically and restored with your workspace.</div></section>
        <WorkspaceAssistant workspaceId={workspaceId} />
        <section className="panel editor-panel"><div className="editor-top"><div className="editor-tabs"><button type="button" onClick={() => setSelectedTab('overview')} className={selectedTab === 'overview' ? 'selected' : ''}><LayoutDashboard size={14} /> Overview</button><button type="button" onClick={() => setSelectedTab('notes')} className={selectedTab === 'notes' ? 'selected' : ''}><FileText size={14} /> Notes</button></div><div className="editor-sync"><span className="save-light" /> Auto-save on</div></div>
          <div className="editor-body" ref={scrollRef} onScroll={handleScroll}>
            {loading || isRestoring ? <div className="loading-panel"><LoaderCircle size={18} className="spin" />{loading ? 'Loading workspace…' : 'Restoring your saved state…'}</div> : selectedTab === 'overview' ? <div className="editor-overview"><span className="overview-symbol"><LayoutDashboard size={19} /></span><h2>Welcome back to {workspace?.name ?? 'your workspace'}</h2><p>Your workspace is ready. Continue in notes or update your workflow stage above. StateSync keeps your edits and scroll position ready for next time.</p><button type="button" className="primary-button" onClick={() => setSelectedTab('notes')}><FileText size={14} /> Open notes</button><div className="overview-facts"><div><span>Created</span><b>{workspace?.createdAt ? new Date(workspace.createdAt).toLocaleDateString() : '—'}</b></div><div><span>Current version</span><b>v{workspace?.currentVersion ?? 1}</b></div><div><span>Last active</span><b>{workspace?.lastActiveAt ? relativeTime(workspace.lastActiveAt) : '—'}</b></div></div></div> : <div className="notes-editor"><div className="notes-title"><div><h2>Working notes</h2><p>Your draft is captured as you write.</p></div><span><Clock3 size={12} /> {wordCount} words</span></div><textarea aria-label="Workspace notes" value={content} onChange={(event) => setContent(event.target.value)} placeholder="Start writing. Your progress is saved automatically…" /><div className="editor-status"><span><ShieldCheck size={13} /> Saved locally to this device</span><span>Markdown-friendly · {content.length} characters</span></div></div>}
          </div>
        </section>
      </section>
      <aside className="detail-side-column"><section className="panel detail-side-card"><div className="panel-title"><div><h2>Recovery status</h2><p>This workspace is protected.</p></div><span className="detail-side-icon"><ShieldCheck size={16} /></span></div><div className="recovery-status-row"><span className="save-light" /><span><b>Local recovery active</b><small>Changes stored on this device</small></span></div><div className="recovery-status-row"><Cloud size={15} className="side-cloud" /><span><b>Cloud sync</b><small>Syncs when you’re online</small></span></div><Link to="/recovery" className="side-card-link">Open recovery center <ArrowLeft size={13} /></Link></section>
        <VersionHistoryPanel key={workspaceId} workspaceId={workspaceId} />
        <section className="detail-tip"><span><Sparkles size={14} /></span><div><b>Pick up anywhere</b><p>Your notes, workflow stage, and scroll position are restored when you return.</p></div></section>
      </aside>
    </div>
    <ConflictResolutionModal workspaceId={workspaceId} onResolved={() => undefined} />
  </AppShell>;
}
function FolderIcon() { return <FileText size={11} />; }
