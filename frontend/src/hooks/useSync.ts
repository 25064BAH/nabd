import { useEffect, useState } from 'react';
import { syncEngine } from '../sync/SyncEngine';

export function useSyncStatus() {
  const [state, setState] = useState({ online: navigator.onLine, pending: 0, syncing: false, lastStatus: null as any });
  useEffect(() => syncEngine.subscribe(setState) as any, []);
  return state;
}