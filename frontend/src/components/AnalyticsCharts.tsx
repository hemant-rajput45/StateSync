import type { WorkflowStage } from '../types/workspace';

// Colors resolve through CSS design tokens so charts adapt to Dark, Light and
// System themes without hardcoded hex values.
const STAGE_VAR: Record<WorkflowStage, string> = {
  DRAFT: 'var(--stage-draft)',
  IN_PROGRESS: 'var(--stage-progress)',
  REVIEW: 'var(--stage-review)',
  COMPLETED: 'var(--stage-completed)',
};
const STAGES: WorkflowStage[] = ['DRAFT', 'IN_PROGRESS', 'REVIEW', 'COMPLETED'];
const STAGE_LABEL: Record<WorkflowStage, string> = {
  DRAFT: 'Draft',
  IN_PROGRESS: 'In progress',
  REVIEW: 'Review',
  COMPLETED: 'Completed',
};

export function WorkflowDistributionChart({ counts }: { counts: Record<WorkflowStage, number> }) {
  const total = STAGES.reduce((sum, stage) => sum + counts[stage], 0);
  const segments = STAGES.reduce<{ stage: WorkflowStage; value: number; offset: number }[]>((items, stage) => {
    const value = total ? counts[stage] / total * 100 : 0;
    const offset = items.length ? items[items.length - 1].offset + items[items.length - 1].value : 0;
    items.push({ stage, value, offset });
    return items;
  }, []);
  return <div className="analytics-donut-layout">
    {total ? <svg className="analytics-donut" viewBox="0 0 120 120" role="img" aria-label={`Workflow distribution across ${total} workspaces`}>
      <circle cx="60" cy="60" r="43" fill="none" className="chart-track" strokeWidth="15" />
      {segments.filter((item) => item.value > 0).map(({ stage, value, offset: start }) => <circle key={stage} cx="60" cy="60" r="43" fill="none" style={{ stroke: STAGE_VAR[stage] }} strokeWidth="15" strokeDasharray={`${value * 2.7018} ${270.18 - value * 2.7018}`} strokeDashoffset={-start * 2.7018} transform="rotate(-90 60 60)"><title>{`${STAGE_LABEL[stage]}: ${counts[stage]} workspace${counts[stage] === 1 ? '' : 's'} (${Math.round(value)}%)`}</title></circle>)}
      <text x="60" y="57" textAnchor="middle" className="chart-center-value">{total}</text><text x="60" y="71" textAnchor="middle" className="chart-center-label">workspaces</text>
    </svg> : <div className="chart-empty">No workspace stages to chart yet.</div>}
    <div className="chart-legend">{STAGES.map((stage) => <div key={stage}><span className="legend-swatch" style={{ background: STAGE_VAR[stage] }} /><span>{STAGE_LABEL[stage]}</span><b>{counts[stage]}</b></div>)}</div>
  </div>;
}

export interface ActivityPoint { label: string; snapshots: number; updates: number }

export function ActivityTrendChart({ points }: { points: ActivityPoint[] }) {
  if (!points.length || points.every((point) => point.snapshots === 0 && point.updates === 0)) return <div className="chart-empty">No saved activity is available for this period.</div>;
  const width = 640; const height = 220; const left = 30; const right = 14; const top = 18; const bottom = 34;
  const max = Math.max(1, ...points.flatMap((point) => [point.snapshots, point.updates]));
  const x = (index: number) => left + (points.length < 2 ? 0 : index / (points.length - 1)) * (width - left - right);
  const y = (value: number) => height - bottom - value / max * (height - top - bottom);
  const line = (key: 'snapshots' | 'updates') => points.map((point, index) => `${index ? 'L' : 'M'} ${x(index)} ${y(point[key])}`).join(' ');
  const tickIndexes = [...new Set([0, Math.floor((points.length - 1) / 3), Math.floor((points.length - 1) * 2 / 3), points.length - 1])];
  const dots = points.flatMap((point, index) => ([
    { key: `snapshots-${index}`, cx: x(index), cy: y(point.snapshots), series: 'snapshots', value: point.snapshots, label: point.label },
    { key: `updates-${index}`, cx: x(index), cy: y(point.updates), series: 'updates', value: point.updates, label: point.label },
  ])).filter((dot) => dot.value > 0);
  return <div className="activity-chart-wrap"><svg viewBox={`0 0 ${width} ${height}`} className="activity-chart" role="img" aria-label="Local snapshot saves and latest workspace update dates over time">
    {[0, .5, 1].map((fraction) => { const yLine = top + fraction * (height - top - bottom); return <line key={fraction} x1={left} x2={width - right} y1={yLine} y2={yLine} className="chart-gridline" />; })}
    <path d={line('snapshots')} className="chart-line snapshots-line" /><path d={line('updates')} className="chart-line updates-line" />
    {dots.map((dot) => <circle key={dot.key} cx={dot.cx} cy={dot.cy} r="3" className={`chart-dot ${dot.series}`}><title>{`${dot.label} · ${dot.series === 'snapshots' ? 'Local snapshots' : 'Latest updates'}: ${dot.value}`}</title></circle>)}
    {tickIndexes.map((index) => <text key={index} x={x(index)} y={height - 10} textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'} className="chart-axis-label">{points[index].label}</text>)}
  </svg><div className="chart-legend chart-legend-inline"><div><span className="legend-line snapshots" /> Local snapshots</div><div><span className="legend-line updates" /> Latest workspace update dates</div></div></div>;
}

export function SyncBreakdown({ synced, pending, failed }: { synced: number; pending: number; failed: number }) {
  const total = synced + pending + failed;
  const values = [
    { name: 'Confirmed server saves', value: synced, color: 'var(--status-synced)' },
    { name: 'Pending changes', value: pending, color: 'var(--status-pending)' },
    { name: 'Retried changes', value: failed, color: 'var(--status-failed)' },
  ];
  let offset = 0;
  return <div className="analytics-donut-layout">
    {total ? <svg className="analytics-donut" viewBox="0 0 120 120" role="img" aria-label="Sync change breakdown">
      <circle cx="60" cy="60" r="43" fill="none" className="chart-track" strokeWidth="15" />
      {values.filter((item) => item.value > 0).map((item) => { const portion = item.value / total * 100; const currentOffset = offset; offset += portion; return <circle key={item.name} cx="60" cy="60" r="43" fill="none" style={{ stroke: item.color }} strokeWidth="15" strokeDasharray={`${portion * 2.7018} ${270.18 - portion * 2.7018}`} strokeDashoffset={-currentOffset * 2.7018} transform="rotate(-90 60 60)"><title>{`${item.name}: ${item.value} (${Math.round(portion)}%)`}</title></circle>; })}
      <text x="60" y="57" textAnchor="middle" className="chart-center-value">{total}</text><text x="60" y="71" textAnchor="middle" className="chart-center-label">changes</text>
    </svg> : <div className="chart-empty">No sync activity recorded yet.</div>}
    <div className="chart-legend">{values.map((item) => <div key={item.name}><span className="legend-swatch" style={{ background: item.color }} /><span>{item.name}</span><b>{item.value}</b></div>)}</div>
  </div>;
}

export function RecoveryBars({ localSnapshots, serverSnapshots, serverSaves }: { localSnapshots: number; serverSnapshots: number; serverSaves: number }) {
  const values = [{ label: 'Local snapshots', value: localSnapshots, color: 'var(--stage-progress)' }, { label: 'Current server snapshots', value: serverSnapshots, color: 'var(--stage-review)' }, { label: 'Confirmed server saves', value: serverSaves, color: 'var(--stage-completed)' }];
  const max = Math.max(1, ...values.map((item) => item.value));
  if (!values.some((item) => item.value > 0)) return <div className="chart-empty">No recovery snapshots recorded yet.</div>;
  return <div className="recovery-bars">{values.map((item) => <div className="recovery-bar-row" key={item.label}><span>{item.label}</span><div className="recovery-bar-track"><i style={{ width: `${item.value ? Math.max(4, item.value / max * 100) : 0}%`, background: item.color }} /></div><b>{item.value}</b></div>)}</div>;
}
