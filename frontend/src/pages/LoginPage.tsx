import { useState, type FormEvent } from 'react';
import { ArrowRight, Command } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { extractErrorMessage } from '../lib/errorUtils';
import { authService } from '../services/authService';
import { useAuthStore } from '../store/useAuthStore';

interface LoginRedirectState {
  from?: { pathname?: string; search?: string };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const deviceIdentifier = useAuthStore((state) => state.deviceIdentifier);
  const setSession = useAuthStore((state) => state.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolveRedirectTarget = (): string => {
    const from = (location.state as LoginRedirectState | null)?.from;
    const path = from?.pathname ? `${from.pathname}${from.search ?? ''}` : '';
    // Only allow internal routes to avoid open-redirect via crafted router state.
    return path.startsWith('/') && !path.startsWith('//') ? path : '/dashboard';
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault(); setError(null); setSubmitting(true);
    try { const auth = await authService.login({ email, password, deviceIdentifier, deviceName: navigator.platform || 'Web Browser' }); setSession(auth); navigate(resolveRedirectTarget(), { replace: true }); }
    catch (err) { setError(extractErrorMessage(err, 'Unable to sign in')); }
    finally { setSubmitting(false); }
  };
  return <AuthLayout><div className="auth-card"><div className="eyebrow">WELCOME BACK</div><h2>Sign in to your space</h2><p>Your work is right where you left it.</p>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <form onSubmit={(event) => void handleSubmit(event)}><div className="auth-fields"><label>Email address<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></label></div><button type="submit" disabled={submitting} className="auth-submit">{submitting ? 'Signing in…' : <>Sign in <ArrowRight size={15} /></>}</button></form>
    <div className="auth-foot"><span>New to StateSync? <Link to="/register">Create an account</Link></span><Link to="/status">System status</Link></div><div className="auth-legal"><Command size={12} /> Your work is saved securely across sessions.</div>
  </div></AuthLayout>;
}
