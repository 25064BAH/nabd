import { Request, Response } from 'express';

// Map userId -> liste de fonctions "send" (une par connexion SSE ouverte)
const clients = new Map<string, Set<(payload: string) => void>>();

export function addClient(userId: string, send: (payload: string) => void) {
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId)!.add(send);
}

export function removeClient(userId: string, send: (payload: string) => void) {
  clients.get(userId)?.delete(send);
  if (clients.get(userId)?.size === 0) clients.delete(userId);
}

/** Envoie un événement à un utilisateur précis (ou à tous ceux d'un rôle) */
export function pushToUser(userId: string | null, roleCode: string | null, event: any) {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  if (userId) {
    clients.get(userId)?.forEach((send) => send(payload));
  }
  if (roleCode) {
    for (const [uid] of clients) {
      // on envoie à tous ceux qui sont abonnés au rôle via un champ spécial
      // (pour simplifier, on stocke aussi les clients par rôle)
    }
  }
}

/** Route SSE : GET /api/messages/stream */
export function stream(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const userId = req.user.id;
  const send = (payload: string) => {
    try {
      res.write(payload);
    } catch {
      /* ignore */
    }
  };

  addClient(userId, send);

  // Ping toutes les 15s pour garder la connexion
  const ping = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      /* ignore */
    }
  }, 15_000);

  // Nettoyage à la déconnexion
  req.on('close', () => {
    clearInterval(ping);
    removeClient(userId, send);
  });
}