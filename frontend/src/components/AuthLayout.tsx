import type { ReactNode } from 'react';
import { Command, Database, ShieldCheck, Wifi } from 'lucide-react';

export function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="auth-page"><section className="auth-visual"><div className="auth-brand"><span className="brand-mark"><Command size={19} /></span><span>statesync</span></div><div className="auth-hero"><div className="eyebrow"><span className="auth-live-dot" /> BUILT FOR THE WAY YOU WORK</div><h1>Close the tab.<br /><span>Keep your place.</span></h1><p>StateSync remembers your work, your progress, and the little details that help you pick up right where you left off.</p><div className="auth-feature-list"><span><Database size={15} /> Saved locally as you work</span><span><Wifi size={15} /> Sync resumes when you reconnect</span><span><ShieldCheck size={15} /> Your state stays recoverable</span></div></div><div className="auth-visual-foot"><span>StateSync · Work that remembers.</span><span>SNH ’26</span></div></section><section className="auth-form-side">{children}</section></div>;
}
