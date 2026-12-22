import nodemailer, { type Transporter } from 'nodemailer';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { env, isMailConfigured } from '../config/env';

let transporter: Transporter | null = null;

export function getTransporter(): Transporter {
  if (!isMailConfigured()) throw new Error('SMTP_NOT_CONFIGURED');
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    });
  }
  return transporter;
}

export async function verifySmtp(): Promise<{ configured: boolean; ok?: boolean; message?: string }> {
  if (!isMailConfigured()) {
    return { configured: false, message: 'SMTP non configuré' };
  }
  try {
    await getTransporter().verify();
    return { configured: true, ok: true };
  } catch (e: any) {
    return { configured: true, ok: false, message: e?.message ?? 'SMTP error' };
  }
}

export interface SendMailInput {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
  inReplyTo?: string;
  references?: string;
  fromUserId?: string;
  toUserId?: string;
  threadId?: string;
  saveEvenIfNotSent?: boolean;
}

export async function sendMail(
  input: SendMailInput
): Promise<{ messageId: string; threadId: string; emailSent: boolean; reason?: string }> {
  const threadId = input.threadId ?? uuid();
  const messageId = `<${uuid()}@nabd.mr>`;
  let emailSent = false;
  let reason: string | undefined;

  if (isMailConfigured()) {
    try {
      const info = await getTransporter().sendMail({
        from: env.mailFrom,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html ?? `<p>${(input.text ?? '').replace(/\n/g, '<br/>')}</p>`,
        replyTo: input.replyTo ?? env.smtp.user,
        inReplyTo: input.inReplyTo,
        references: input.references,
        headers: {
          'X-NABD-Thread-Id': threadId,
          'Message-ID': messageId,
        },
      });

      emailSent = true;

      await col('messages').insertOne({
        _id: uuid(),
        thread_id: threadId,
        direction: 'outbound',
        from: env.smtp.user,
        from_user_id: input.fromUserId ?? null,
        to: input.to,
        to_user_id: input.toUserId ?? null,
        subject: input.subject,
        body: input.text ?? '',
        html: input.html ?? null,
        message_id: messageId,
        in_reply_to: input.inReplyTo ?? null,
        references: input.references ?? null,
        smtp_response: info.response,
        email_sent: true,
        read: true,
        created_at: new Date(),
      });

      return { messageId, threadId, emailSent };
    } catch (e: any) {
      reason = e?.message ?? 'SMTP error';
      console.error('[SMTP ERROR]', reason);
    }
  } else {
    reason = 'SMTP_NOT_CONFIGURED';
  }

  if (input.saveEvenIfNotSent !== false) {
    await col('messages').insertOne({
      _id: uuid(),
      thread_id: threadId,
      direction: 'outbound',
      from: env.smtp.user || 'NABD',
      from_user_id: input.fromUserId ?? null,
      to: input.to,
      to_user_id: input.toUserId ?? null,
      subject: input.subject,
      body: input.text ?? '',
      html: input.html ?? null,
      message_id: messageId,
      in_reply_to: input.inReplyTo ?? null,
      references: input.references ?? null,
      email_sent: false,
      error: reason,
      read: true,
      created_at: new Date(),
    });
  }

  return { messageId, threadId, emailSent, reason };
}

export async function fetchIncomingEmails(): Promise<number> {
  // Réception IMAP optionnelle (non configurée dans le mode SMTP simple)
  return 0;
}