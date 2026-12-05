import { useEffect, useState } from 'react';
import {
  Activity,
  Cloud,
  Database,
  Layers,
  RefreshCw,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { statesyncDb } from '../db/statesyncDb';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { extractErrorMessage } from '../lib/errorUtils';
import { apiClient } from '../services/apiClient';
import type { ApiEnvelope, SystemStatus } from '../types/system';

export function FoundationStatusPage() {
  const isOnline = useNetworkStatus();
  const [indexedDbReady, setIndexedDbReady] = useState<boolean | null>(null);
  const [backendStatus, setBackendStatus] = useState<SystemStatus | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const fetchBackendStatus = async () => {
    try {
      const response = await apiClient.get<ApiEnvelope<SystemStatus>>('/system/status');
      if (response.data.success && response.data.data) {
        return { status: response.data.data, error: null };
      }
      return {
        status: null,
        error: response.data.message ?? 'Unexpected API response',
      };
    } catch (error) {
      return {
        status: null,
        error: extractErrorMessage(error, 'Backend API is not reachable.'),
      };
    }
  };

  const checkBackend = async () => {
    setChecking(true);
    setBackendError(null);
    const result = await fetchBackendStatus();
    setBackendStatus(result.status);
    setBackendError(result.error);
    setChecking(false);
  };

  useEffect(() => {
    let active = true;

    statesyncDb
      .open()
      .then(() => {
        if (active) setIndexedDbReady(true);
      })
      .catch(() => {
        if (active) setIndexedDbReady(false);
      });

    void fetchBackendStatus().then((result) => {
      if (!active) return;
      setBackendStatus(result.status);
      setBackendError(result.error);
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-500/30">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight text-white">
                StateSync
              </span>
              <p className="text-xs text-slate-400">
                Never Lose Your Work. Resume Anywhere.
              </p>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ring-1 ${
              isOnline
                ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30'
                : 'bg-amber-500/10 text-amber-300 ring-amber-500/30'
            }`}
          >
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5" />
                Online
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                Offline Mode
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300 ring-1 ring-indigo-500/20">
              Phase 1 Foundation Ready
            </span>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              Intelligent Workspace Recovery Platform
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Core project scaffolding is active across React + TypeScript, Dexie.js
              IndexedDB offline storage, and the Spring Boot 3 modular monolith.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void checkBackend()}
            disabled={checking}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
            Verify API Status
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Offline Engine
              </span>
              <Database className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-3 text-lg font-semibold text-white">
              Dexie.js / IndexedDB
            </p>
            <p className="mt-1 text-sm text-slate-400">
              {indexedDbReady === null
                ? 'Initializing local storage...'
                : indexedDbReady
                  ? 'Local database initialized (workspaces, stateSnapshots, syncQueue).'
                  : 'Failed to open IndexedDB.'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Backend API
              </span>
              <Cloud className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-3 text-lg font-semibold text-white">
              {backendStatus ? `${backendStatus.service} (${backendStatus.status})` : 'Standby'}
            </p>
            <p className="mt-1 text-sm text-slate-400">
              {backendStatus
                ? `Architecture: ${backendStatus.architecture}`
                : backendError}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Security & Sync
              </span>
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-3 text-lg font-semibold text-white">
              JWT + STOMP WebSocket
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Stateless Spring Security and Flyway PostgreSQL migrations configured.
            </p>
          </div>
        </div>

        <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/40 p-6">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <Activity className="h-4 w-4 text-indigo-400" />
            Foundation Modules Prepared
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              'auth (JWT & Sessions)',
              'workspace (Workspaces, Notes, Tasks)',
              'state (UI & Scroll Capture)',
              'sync (Offline Queue & Conflicts)',
              'history (Version Snapshots)',
              'activity (Device Timeline)',
              'recovery (Cross-Device Resume)',
              'common (API Envelope & Errors)',
            ].map((mod) => (
              <div
                key={mod}
                className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300"
              >
                {mod}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
