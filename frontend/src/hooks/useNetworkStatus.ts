import { useEffect } from 'react';
import { useConnectivityStore } from '../store/useConnectivityStore';

/**
 * Keeps the global connectivity store synchronized with browser online/offline events.
 */
export function useNetworkStatus(): boolean {
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const setOnline = useConnectivityStore((state) => state.setOnline);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnline]);

  return isOnline;
}
