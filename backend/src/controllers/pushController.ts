import { Request, Response } from 'express';
import webpush from 'web-push';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { env } from '../config/env';

webpush.setVapidDetails(
  env.vapid.subject,
  env.vapid.publicKey,
  env.vapid.privateKey
);

/** POST /api/push/subscribe */
export async function subscribe(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const { subscription } = req.body as { subscription?: any };
  if (!subscription?.endpoint) {
    return res.status(400).json({ error: 'INVALID_SUBSCRIPTION' });
  }

  await col('push_subscriptions').updateOne(
    { endpoint: subscription.endpoint },
    {
      $set: {
        user_id: req.user.id,
        subscription,
        updated_at: new Date(),
      },
      $setOnInsert: { _id: uuid(), created_at: new Date() },
    },
    { upsert: true }
  );

  res.json({ ok: true });
}

/** POST /api/push/unsubscribe */
export async function unsubscribe(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });
  const { endpoint } = req.body as { endpoint?: string };
  if (!endpoint) return res.status(400).json({ error: 'ENDPOINT_REQUIRED' });

  await col('push_subscriptions').deleteOne({ endpoint, user_id: req.user.id });
  res.json({ ok: true });
}

/** Envoie un push à un utilisateur (appelé depuis notifyNewMessage) */
export async function sendPushToUser(userId: string, payload: {
  title: string;
  body: string;
  url?: string;
}) {
  const subs = await col('push_subscriptions').find({ user_id: userId }).toArray();

  for (const s of subs) {
    try {
      await webpush.sendNotification(s.subscription, JSON.stringify(payload));
    } catch (err: any) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        // Abonnement expiré → supprimer
        await col('push_subscriptions').deleteOne({ _id: s._id });
      }
    }
  }
}