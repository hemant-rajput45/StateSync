import { AlertTriangle, CheckCircle2, Clock, Loader2, WifiOff } from 'lucide-react';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useSyncStore, type SyncStatus } from '../store/useSyncStore';

const STATUS_CONFIGS = {
  offline: {
    Icon: WifiOff,
    label: 'Offline',
    className: 'sync-badge sync-badge-offline',
    spin: false,
  },
  syncing: {
    Icon: Loader2,
    label: 'Syncing',
    className: 'sync-badge sync-badge-syncing',
    spin: true,
  },
  synced: {
    Icon: CheckCircle2,
    label: 'Synced',
    className: 'sync-badge sync-badge-synced',
    spin: false,
  },
  pending: {
    Icon: Clock,
    label: 'Pending',
    className: 'sync-badge sync-badge-pending',
    spin: false,
  },
  conflict: {
    Icon: AlertTriangle,
    label: 'Conflict',
    className: 'sync-badge sync-badge-conflict',
    spin: false,
  },
} as const;

export function SyncStatusBadge({ compact = false, pending, conflict }: { compact?: boolean; pending?: number; conflict?: boolean }) {
  const isOnline = useNetworkStatus();
  const isSyncing = useSyncStore((state) => state.isSyncing);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const conflictCount = useSyncStore((state) => state.conflictCount);

  const status: SyncStatus = !isOnline
    ? 'offline'
    : isSyncing
      ? 'syncing'
      : (conflict ?? conflictCount > 0)
        ? 'conflict'
      : (pending ?? pendingCount) === 0
          ? 'synced'
          : 'pending';

  const { Icon, label, className, spin } = STATUS_CONFIGS[status];

  return (
    <div
      className={`${className} ${compact ? 'sync-compact' : ''}`}
    >
      <Icon className={`sync-badge-icon ${spin ? 'animate-spin' : ''}`} />
      <span>{compact ? status === 'offline' ? 'Offline' : status === 'conflict' ? 'Conflict' : status === 'pending' ? 'Pending' : status === 'syncing' ? 'Syncing' : 'Saved' : label}</span>
    </div>
  );
}

