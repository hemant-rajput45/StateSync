import { useEffect, useState } from 'react';
import { AlertCircle, LoaderCircle, Send, Sparkles } from 'lucide-react';
import { statesyncDb } from '../db/statesyncDb';
import { assistantService, type AssistantSnapshotSummary } from '../services/assistantService';

const PROMPTS = [
  'Summarize my progress and suggest the best next actions.',
  'What should I know before resuming this workspace?',
  'Review the recovery snapshots and explain what changed over time.',
];

export function WorkspaceAssistant({ workspaceId }: { workspaceId: string }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void assistantService.getStatus().then((status) => { if (active) setAvailable(status.available); })
      .catch(() => { if (active) setAvailable(false); });
    return () => { active = false; };
  }, []);

  const ask = async (prompt: string) => {
    setBusy(true); setError(''); setAnswer('');
    try {
      const snapshots = await statesyncDb.stateSnapshots.where('workspaceId').equals(workspaceId).toArray();
      const summaries: AssistantSnapshotSummary[] = snapshots
        .sort((a, b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt)).slice(0, 20)
        .map(({ capturedAt, workflowStage, selectedTab, content }) => ({ capturedAt, workflowStage, selectedTab, contentLength: content.length }));
      setAnswer(await assistantService.ask(workspaceId, prompt, summaries));
    } catch {
      setError('The assistant could not respond right now. Your workspace and recovery data were not changed.');
    } finally { setBusy(false); }
  };

  return <section className="panel assistant-panel">
    <div className="panel-title"><div><div className="eyebrow"><Sparkles size={11} /> SMART RESUME</div><h2>AI workspace assistant</h2></div></div>
    {available === false ? <div className="assistant-unavailable"><AlertCircle size={15} /><span>AI assistance is unavailable. Ask your administrator to enable and configure a provider.</span></div> : available === null ? <div className="assistant-muted">Checking assistant availability…</div> : <>
      <p className="assistant-description">Get a summary, recovery insights, or next steps grounded in this workspace. Asking sends saved workspace notes to your configured AI provider; local snapshot contents stay on this device. Suggestions never apply automatically.</p>
      <div className="assistant-prompts">{PROMPTS.map((prompt) => <button type="button" key={prompt} disabled={busy} onClick={() => void ask(prompt)}>{prompt}</button>)}</div>
      <form className="assistant-form" onSubmit={(event) => { event.preventDefault(); if (question.trim()) void ask(question.trim()); }}>
        <input aria-label="Ask about this workspace" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={1000} placeholder="Ask about your progress or recovery…" />
        <button type="submit" className="primary-button" disabled={busy || !question.trim()}>{busy ? <LoaderCircle size={14} className="spin" /> : <Send size={14} />} Ask</button>
      </form>
      {busy && <div className="assistant-muted"><LoaderCircle size={14} className="spin" /> Reviewing workspace context…</div>}
      {error && <div className="assistant-error" role="alert">{error}</div>}
      {answer && <div className="assistant-answer" aria-live="polite"><b><Sparkles size={13} /> Assistant response</b><p>{answer}</p></div>}
    </>}
  </section>;
}
