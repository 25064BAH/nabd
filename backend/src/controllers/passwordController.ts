import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { sendMail } from '../services/mailService';
import { env } from '../config/env';
import { verifyEmailExistence } from '../utils/emailVerify';
import { audit } from '../utils/audit';
import { isValidEmailSyntax } from '../utils/emailValidator';
import { isValidMauritaniaPhone, formatMauritaniaPhone } from '../utils/phoneValidator';

/** Crée un token et envoie le lien (email si dispo, sinon retourne le lien pour l'admin) */
export async function generateActivationLink(user: {
  _id: string;
  email?: string | null;
  phone?: string | null;
  full_name: string;
}, expiresHours = 24): Promise<{ link: string; sent: boolean }> {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  await col('password_resets').insertOne({
    _id: uuid(),
    user_id: user._id,
    token_hash: tokenHash,
    expires_at: new Date(Date.now() + expiresHours * 3600 * 1000),
    used: false,
    created_at: new Date(),
  });

  const link = `${env.appUrl}/reset-password?token=${token}`;
  let sent = false;

  if (user.email) {
    try {
      await sendMail({
        to: user.email,
        subject: '[NABD] Activez votre compte / Définissez votre mot de passe',
        text: `Bonjour ${user.full_name},

Votre compte NABD a été créé.

Pour définir votre mot de passe, cliquez sur ce lien (valable ${expiresHours} h) :
${link}

Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
        saveEvenIfNotSent: true,
      });
      sent = true;
    } catch (e) {
      console.warn('[activation] email failed', e);
    }
  }

  return { link, sent };
}

export async function forgotPassword(req: Request, res: Response) {
  const identifier = String(req.body?.identifier ?? req.body?.email ?? '').trim();
  if (!identifier) return res.status(400).json({ error: 'IDENTIFIER_REQUIRED' });

  let user = null;

  if (isValidEmailSyntax(identifier)) {
    const emailCheck = await verifyEmailExistence(identifier.toLowerCase());
    if (!emailCheck.valid) return res.status(400).json({ error: emailCheck.reason });
    user = await col('users').findOne({ email: identifier.toLowerCase(), is_active: true });
  } else if (isValidMauritaniaPhone(identifier)) {
    const phone = formatMauritaniaPhone(identifier);
    user = await col('users').findOne({ phone, is_active: true });
  } else {
    return res.status(400).json({ error: 'INVALID_IDENTIFIER' });
  }

  // Réponse neutre
  if (!user) return res.json({ ok: true });

  await generateActivationLink(user, 1);
  await audit({ userId: user._id, action: 'PASSWORD_FORGOT', entity: 'users', entityId: user._id });

  res.json({ ok: true });
}

export async function resetPassword(req: Request, res: Response) {
  const { token, password } = req.body as { token?: string; password?: string };
  if (!token || !password) return res.status(400).json({ error: 'TOKEN_AND_PASSWORD_REQUIRED' });
  if (password.length < 8) return res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const reset = await col('password_resets').findOne({
    token_hash: tokenHash,
    used: false,
    expires_at: { $gt: new Date() },
  });
  if (!reset) return res.status(400).json({ error: 'INVALID_OR_EXPIRED_TOKEN' });

  const hash = await bcrypt.hash(password, 10);
  await col('users').updateOne(
    { _id: reset.user_id },
    { $set: { password_hash: hash, updated_at: new Date() } }
  );
  await col('password_resets').updateOne({ _id: reset._id }, { $set: { used: true } });

  await audit({ userId: reset.user_id, action: 'PASSWORD_RESET', entity: 'users', entityId: reset.user_id });

  res.json({ ok: true });
}