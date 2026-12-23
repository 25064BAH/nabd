import { useEffect, useRef } from 'react';

interface RealtimeEvent {
  kind: 'notification' | 'message';
  notification?: any;
  threadId?: string;
  subject?: string;
  from?: string;
}

/**
 * Ouvre une connexion SSE vers /api/messages/stream.
 * Appelle `onEvent` à chaque événement reçu, sans refresh manuel.
 */
export function useRealtime(onEvent: (e: RealtimeEvent) => void) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    let es: EventSource | null = null;
    let stopped = false;

    const connect = () => {
      const token = localStorage.getItem('nabd_access');
      if (!token) return;

      // EventSource ne permet pas d'envoyer un header Authorization,
      // donc on passe le token en query string.
      const base = import.meta.env.VITE_API_URL || '/api';
      es = new EventSource(`${base}/messages/stream?token=${encodeURIComponent(token)}`);

      es.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data) as RealtimeEvent;
          onEventRef.current(data);
        } catch {
          /* ignore */
        }
      };

      es.onerror = () => {
        es?.close();
        if (!stopped) setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      stopped = true;
      es?.close();
    };
  }, []);
}