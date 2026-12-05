import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionStatus = useAuthStore((state) => state.sessionStatus);
  const location = useLocation();

  if (sessionStatus === 'verifying') return <div className="route-loading" role="status" aria-label="Verifying session"><span className="loading-spinner" /></div>;

  if (!accessToken) {
    // Preserve the intended destination so a successful login can return here.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}

export function GuestRoute({ children }: { children: ReactNode }) {
  const sessionStatus = useAuthStore((state) => state.sessionStatus);
  if (sessionStatus === 'verifying') return <div className="route-loading" role="status" aria-label="Verifying session"><span className="loading-spinner" /></div>;
  if (sessionStatus === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
