import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from './components/ProtectedRoute';
import { useAutoSync } from './hooks/useAutoSync';
import { FoundationStatusPage } from './pages/FoundationStatusPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { WorkspaceDetailPage } from './pages/WorkspaceDetailPage';
import { WorkspacesPage } from './pages/WorkspacesPage';
import { ActivityPage, RecoveryPage, SettingsPage } from './pages/WorkspaceInsightsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { authService } from './services/authService';
import { useAuthStore } from './store/useAuthStore';
import { useEffect } from 'react';
import { ToastViewport } from './components/ToastViewport';

export function App() {
  useAutoSync();
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionStatus = useAuthStore((state) => state.sessionStatus);
  useEffect(() => { if (accessToken && sessionStatus === 'verifying') void authService.verifyStoredSession(); }, [accessToken, sessionStatus]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
        <Route path="/status" element={<FoundationStatusPage />} />
        <Route
          path="/dashboard"
          element={<ProtectedRoute><WorkspacesPage /></ProtectedRoute>}
        />
        <Route
          path="/workspaces"
          element={
            <ProtectedRoute>
              <WorkspacesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/workspaces/:workspaceId"
          element={
            <ProtectedRoute>
              <WorkspaceDetailPage />
            </ProtectedRoute>
          }
        />
        <Route path="/activity" element={<ProtectedRoute><ActivityPage /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
        <Route path="/recovery" element={<ProtectedRoute><RecoveryPage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/" element={<Navigate to="/workspaces" replace />} />
        <Route path="*" element={<Navigate to="/workspaces" replace />} />
      </Routes>
      <ToastViewport />
    </BrowserRouter>
  );
}

export default App;
