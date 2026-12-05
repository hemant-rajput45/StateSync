import { useState, type FormEvent } from 'react';
import { ArrowRight, Command } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { extractErrorMessage } from '../lib/errorUtils';
import { authService } from '../services/authService';
import { useAuthStore } from '../store/useAuthStore';

export function RegisterPage() {
  const navigate = useNavigate();
  const deviceIdentifier = useAuthStore((state) => state.deviceIdentifier);
  const setSession = useAuthStore((state) => state.setSession);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault(); setError(null); setSubmitting(true);
    try { const auth = await authService.register({ fullName, email, password, deviceIdentifier, deviceName: navigator.platform || 'Web Browser' }); setSession(auth); navigate('/dashboard', { replace: true }); }
    catch (err) { setError(extractErrorMessage(err, 'Unable to create account')); }
    finally { setSubmitting(false); }
  };
  return <AuthLayout><div className="auth-card"><div className="eyebrow">GET STARTED</div><h2>Create your account</h2><p>A little more continuity for your workday.</p>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <form onSubmit={(event) => void handleSubmit(event)}><div className="auth-fields"><label>Full name<input type="text" required minLength={2} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" /></label><label>Email address<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label><label>Password <span className="label-hint">8 characters minimum</span><input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Create a password" /></label></div><button type="submit" disabled={submitting} className="auth-submit">{submitting ? 'Creating account…' : <>Create account <ArrowRight size={15} /></>}</button></form>
    <div className="auth-foot"><span>Already have an account? <Link to="/login">Sign in</Link></span><Link to="/status">System status</Link></div><div className="auth-legal"><Command size={12} /> Your work is saved securely across sessions.</div>
  </div></AuthLayout>;
}
