import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { sendMail, fetchIncomingEmails, verifySmtp } from '../services/mailService';
import { isValidEmailSyntax } from '../utils/emailValidator';
import { audit } from '../utils/audit';
import { pushToUser } from './realtimeController';
import { sendPushToUser } from './pushController';

async function notifyNewMessage(opts: {
  type: 'internal_message' | 'external_email' | 'message_reply' | 'email_received';
  title: string;
  body: string;
  toUserId?: string | null;
  roleCode?: string | null;
  fromUserId?: string | null;
}) {
  const notification = {
    _id: uuid(),
    role_code: opts.roleCode ?? null,
    user_id: opts.toUserId ?? null,
    from_user_id: opts.fromUserId ?? null,
    type: opts.type,
    title: opts.title,
    body: opts.body,
    is_read: false,
    created_at: new Date(),
  };
  await col('notifications').insertOne(notification);

  // SSE (app ouverte)
  pushToUser(opts.toUserId ?? null, opts.roleCode ?? null, {
    kind: 'notification',
    notification,
  });

  // Web Push (app fermée / téléphone verrouillé)
  if (opts.toUserId) {
    try {
      await sendPushToUser(opts.toUserId, {
        title: opts.title,
        body: opts.body,
        url: '/notifications',
      });
    } catch (e) {
      console.warn('[push] failed', e);
    }
  }
}

export async function testSmtp(_req: Request, res: Response) {
  const result = await verifySmtp();
  res.json(result);
}

export async function listMessages(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const isAdmin = req.user.role === 'admin';
  const filter = isAdmin
    ? {}
    : {
        $or: [
          { from_user_id: req.user.id },
          { to_user_id: req.user.id },
          { from: req.user.email },
          { to: req.user.email },
        ],
      };

  const rows = await col('messages').find(filter).sort({ created_at: -1 }).limit(200).toArray();
  res.json({ data: rows });
}

export async function listThreads(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const isAdmin = req.user.role === 'admin';
  const match = isAdmin
    ? {}
    : {
        $or: [
          { from_user_id: req.user.id },
          { to_user_id: req.user.id },
          { from: req.user.email },
          { to: req.user.email },
        ],
      };

  const rows = await col('messages')
    .aggregate([
      { $match: match },
      { $sort: { created_at: 1 } },
      {
        $group: {
          _id: '$thread_id',
          subject: { $first: '$subject' },
          last_at: { $last: '$created_at' },
          count: { $sum: 1 },
          unread: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$read', false] }, { $ne: ['$from_user_id', req.user.id] }] },
                1,
                0,
              ],
            },
          },
          last_message: { $last: '$$ROOT' },
        },
      },
      { $sort: { last_at: -1 } },
      { $limit: 100 },
    ])
    .toArray();

  res.json({ data: rows });
}

export async function getThread(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const rows = await col('messages')
    .find({ thread_id: req.params.threadId })
    .sort({ created_at: 1 })
    .toArray();
  res.json({ data: rows });
}

export async function sendInternalMessage(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const { to_user_id, subject, body, send_email } = req.body as {
    to_user_id?: string;
    subject: string;
    body: string;
    send_email?: boolean;
  };

  if (!subject || !body) return res.status(400).json({ error: 'SUBJECT_AND_BODY_REQUIRED' });
  if (!to_user_id) return res.status(400).json({ error: 'TO_USER_REQUIRED' });

  const targetUser = await col('users').findOne({ _id: to_user_id });
  if (!targetUser) return res.status(404).json({ error: 'RECIPIENT_NOT_FOUND' });

  const threadId = uuid();

  await col('messages').insertOne({
    _id: uuid(),
    thread_id: threadId,
    direction: 'internal',
    from: req.user.email,
    from_user_id: req.user.id,
    to: targetUser.email,
    to_user_id: targetUser._id,
    subject,
    body,
    read: false,
    created_at: new Date(),
  });

  await notifyNewMessage({
    type: 'internal_message',
    title: `Message de ${req.user.email}`,
    body: subject,
    toUserId: targetUser._id,
    fromUserId: req.user.id,
  });

  pushToUser(targetUser._id, null, {
    kind: 'message',
    threadId,
    subject,
    from: req.user.email,
  });

  let emailSent = false;
  let reason: string | undefined;

  if (send_email) {
    const result = await sendMail({
      to: targetUser.email,
      subject: `[NABD] ${subject}`,
      text: `${body}\n\n—\nEnvoyé via NABD. Répondez à cet email pour répondre dans l'application.`,
      fromUserId: req.user.id,
      toUserId: targetUser._id,
      threadId,
      replyTo: req.user.email,
      saveEvenIfNotSent: false,
    });
    emailSent = result.emailSent;
    reason = result.reason;
  }

  await audit({
    userId: req.user.id,
    action: 'MESSAGE_SEND',
    entity: 'messages',
    newValue: { to: targetUser.email, subject, emailSent },
  });

  res.status(201).json({
    ok: true,
    thread_id: threadId,
    email_sent: emailSent,
    reason: emailSent ? undefined : reason,
  });
}

export async function replyMessage(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const { thread_id } = req.params;
  const { body, send_email } = req.body as { body: string; send_email?: boolean };
  if (!body) return res.status(400).json({ error: 'BODY_REQUIRED' });

  const lastMsg = await col('messages')
    .find({ thread_id })
    .sort({ created_at: -1 })
    .limit(1)
    .toArray();
  const last = lastMsg[0];
  if (!last) return res.status(404).json({ error: 'THREAD_NOT_FOUND' });

  const replyToEmail: string = last.direction === 'inbound' ? last.from : last.to;
  const replyToUser = await col('users').findOne({ email: replyToEmail });

  await col('messages').insertOne({
    _id: uuid(),
    thread_id,
    direction: 'outbound',
    from: req.user.email,
    from_user_id: req.user.id,
    to: replyToEmail,
    to_user_id: replyToUser ? replyToUser._id : null,
    subject: last.subject.startsWith('Re:') ? last.subject : `Re: ${last.subject}`,
    body,
    in_reply_to: last.message_id ?? null,
    references: last.references ?? last.message_id ?? null,
    read: false,
    created_at: new Date(),
  });

  if (replyToUser) {
    await notifyNewMessage({
      type: 'message_reply',
      title: `Réponse de ${req.user.email}`,
      body: last.subject,
      toUserId: replyToUser._id,
      fromUserId: req.user.id,
    });

    pushToUser(replyToUser._id, null, {
      kind: 'message',
      threadId: thread_id,
      subject: last.subject,
      from: req.user.email,
    });
  }

  let emailSent = false;
  let reason: string | undefined;

  if (send_email) {
    const result = await sendMail({
      to: replyToEmail,
      subject: last.subject.startsWith('Re:') ? last.subject : `Re: ${last.subject}`,
      text: `${body}\n\n—\nRéponse envoyée via NABD.`,
      fromUserId: req.user.id,
      toUserId: replyToUser ? replyToUser._id : undefined,
      threadId: thread_id,
      inReplyTo: last.message_id ?? undefined,
      references: last.references ?? last.message_id ?? undefined,
      replyTo: req.user.email,
      saveEvenIfNotSent: false,
    });
    emailSent = result.emailSent;
    reason = result.reason;
  }

  await audit({
    userId: req.user.id,
    action: 'MESSAGE_REPLY',
    entity: 'messages',
    newValue: { thread_id, to: replyToEmail, emailSent },
  });

  res.status(201).json({
    ok: true,
    email_sent: emailSent,
    reason: emailSent ? undefined : reason,
  });
}

export async function sendExternalEmail(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const { to, subject, body } = req.body as { to: string; subject: string; body: string };
  const recipient = (to ?? '').trim().toLowerCase();

  if (!recipient || !subject || !body) {
    return res.status(400).json({ error: 'TO_SUBJECT_BODY_REQUIRED' });
  }
  if (!isValidEmailSyntax(recipient)) {
    return res.status(400).json({ error: 'INVALID_EMAIL_SYNTAX' });
  }

  const threadId = uuid();

  const result = await sendMail({
    to: recipient,
    subject,
    text: body,
    fromUserId: req.user.id,
    threadId,
    replyTo: req.user.email,
    saveEvenIfNotSent: true,
  });

  await notifyNewMessage({
    type: 'external_email',
    title: `Email envoyé par ${req.user.email}`,
    body: `${subject} → ${recipient}`,
    roleCode: 'admin',
    fromUserId: req.user.id,
  });

  await audit({
    userId: req.user.id,
    action: 'EMAIL_SEND_EXTERNAL',
    entity: 'messages',
    newValue: { to: recipient, subject, emailSent: result.emailSent },
  });

  res.status(201).json({
    ok: true,
    thread_id: result.threadId,
    email_sent: result.emailSent,
    reason: result.emailSent ? undefined : result.reason,
  });
}

export async function pullIncomingEmails(_req: Request, res: Response) {
  try {
    const count = await fetchIncomingEmails();
    res.json({ imported: count });
  } catch (e: any) {
    res.status(500).json({ error: 'IMAP_ERROR', message: e?.message ?? 'IMAP error' });
  }
}

export async function markRead(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });
  await col('messages').updateOne({ _id: req.params.id }, { $set: { read: true } });
  res.json({ ok: true });
}

export async function markThreadRead(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });
  await col('messages').updateMany(
    { thread_id: req.params.threadId, read: false },
    { $set: { read: true } }
  );
  res.json({ ok: true });
}

export async function listUsersForMessaging(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const rows = await col('users')
    .find({ is_active: true })
    .project({ _id: 1, email: 1, phone: 1, full_name: 1, role_id: 1 })
    .toArray();
  res.json({ data: rows });
}

export async function deleteThread(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const { threadId } = req.params;
  const isAdmin = req.user.role === 'admin';

  const firstMsg = await col('messages').findOne({ thread_id: threadId });
  if (!firstMsg) return res.status(404).json({ error: 'THREAD_NOT_FOUND' });

  if (!isAdmin) {
    const participates =
      firstMsg.from_user_id === req.user.id ||
      firstMsg.to_user_id === req.user.id ||
      firstMsg.from === req.user.email ||
      firstMsg.to === req.user.email;
    if (!participates) return res.status(403).json({ error: 'FORBIDDEN' });
  }

  const result = await col('messages').deleteMany({ thread_id: threadId });

  await audit({
    userId: req.user.id,
    action: 'THREAD_DELETE',
    entity: 'messages',
    entityId: threadId,
    newValue: { deletedCount: result.deletedCount },
  });

  res.json({ ok: true, deleted: result.deletedCount });
}

export async function deleteMessage(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const msg = await col('messages').findOne({ _id: req.params.id });
  if (!msg) return res.status(404).json({ error: 'NOT_FOUND' });

  const isAdmin = req.user.role === 'admin';
  const participates =
    msg.from_user_id === req.user.id ||
    msg.to_user_id === req.user.id ||
    msg.from === req.user.email ||
    msg.to === req.user.email;

  if (!isAdmin && !participates) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }

  await col('messages').deleteOne({ _id: req.params.id });

  await audit({
    userId: req.user.id,
    action: 'MESSAGE_DELETE',
    entity: 'messages',
    entityId: req.params.id,
    oldValue: { subject: msg.subject, from: msg.from, to: msg.to },
  });

  res.json({ ok: true });
}

export async function deleteNotification(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const notif = await col('notifications').findOne({ _id: req.params.id });
  if (!notif) return res.status(404).json({ error: 'NOT_FOUND' });

  const isAdmin = req.user.role === 'admin';
  const mine =
    notif.user_id === req.user.id ||
    notif.role_code === req.user.role ||
    notif.role_code === null;

  if (!isAdmin && !mine) return res.status(403).json({ error: 'FORBIDDEN' });

  await col('notifications').deleteOne({ _id: req.params.id });
  res.json({ ok: true });
}

export async function markAllNotificationsRead(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  await col('notifications').updateMany(
    {
      $or: [
        { user_id: req.user.id },
        { role_code: req.user.role },
        { role_code: null },
      ],
      is_read: false,
    },
    { $set: { is_read: true } }
  );
  res.json({ ok: true });
}

export async function clearReadNotifications(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  const result = await col('notifications').deleteMany({
    $or: [
      { user_id: req.user.id },
      { role_code: req.user.role },
      { role_code: null },
    ],
    is_read: true,
  });
  res.json({ ok: true, deleted: result.deletedCount });
}