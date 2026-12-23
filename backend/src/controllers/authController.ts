import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import crypto from 'crypto';
import { col } from '../config/db';
import { loginSchema } from '../validators/schemas';
import { signAccess, signRefresh, verifyRefresh } from '../utils/jwt';
import { audit } from '../utils/audit';
import { isValidEmailSyntax } from '../utils/emailValidator';
import { isValidMauritaniaPhone, formatMauritaniaPhone } from '../utils/phoneValidator';

async function loadPermissions(roleId: string): Promise<string[]> {
  const rp = await col('role_permissions').find({ role_id: roleId }).toArray();
  if (!rp.length) return [];
  const permIds = rp.map((r) => r.permission_id);
  const perms = await col('permissions').find({ _id: { $in: permIds } }).toArray();
  return perms.map((p) => p.code as string);
}

/**
 * Crée un compte automatiquement si l'email est inconnu (login OPEN).
 * Rôle par défaut : secretary (sinon nurse).
 */
async function autoProvisionUser(email: string, password: string) {
  const roleDoc =
    (await col('roles').findOne({ code: 'secretary' })) ??
    (await col('roles').findOne({ code: 'nurse' }));
  if (!roleDoc) return null;

  const id = uuid();
  const hash = await bcrypt.hash(password, 10);

  await col('users').insertOne({
    _id: id,
    email: email.toLowerCase(),
    phone: null,
    full_name: email.split('@')[0],
    password_hash: hash,
    role_id: roleDoc._id,
    department_id: null,
    is_active: true,
    created_at: new Date(),
    updated_at: new Date(),
  });

  return await col('users').findOne({ _id: id });
}

export async function login(req: Request, res: Response) {
  try {
    const parsed = loginSchema.parse(req.body);
    const identifier = parsed.identifier;
    const password = parsed.password;

    let user = null;

    if (isValidEmailSyntax(identifier)) {
      const email = identifier.toLowerCase();
      user = await col('users').findOne({ email, is_active: true });

      // LOGIN OPEN : si l'email n'existe pas, création automatique
      if (!user) {
        user = await autoProvisionUser(email, password);
      }
    } else if (isValidMauritaniaPhone(identifier)) {
      const phone = formatMauritaniaPhone(identifier);
      user = await col('users').findOne({ phone, is_active: true });
    } else {
      return res.status(400).json({ error: 'INVALID_IDENTIFIER' });
    }

    if (!user) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });

    const role = await col('roles').findOne({ _id: user.role_id });
    if (!role) return res.status(500).json({ error: 'ROLE_NOT_FOUND' });

    const permissions = await loadPermissions(user.role_id);
    const access = signAccess({ sub: user._id, email: user.email ?? '', role: role.code, permissions });
    const refresh = signRefresh(user._id);

    await col('refresh_tokens').insertOne({
      _id: uuid(),
      user_id: user._id,
      token_hash: crypto.createHash('sha256').update(refresh).digest('hex'),
      expires_at: new Date(Date.now() + 7 * 86400000),
      revoked: false,
      created_at: new Date(),
    });

    await audit({ userId: user._id, action: 'LOGIN', entity: 'users', entityId: user._id, ip: req.ip });

    res.json({
      access_token: access,
      refresh_token: refresh,
      user: {
        id: user._id,
        email: user.email ?? null,
        phone: user.phone ?? null,
        full_name: user.full_name,
        role: role.code,
        permissions,
        department_id: user.department_id ?? null,
      },
    });
  } catch (err: any) {
    console.error('[LOGIN ERROR]', err);
    if (err?.name === 'ZodError') {
      return res.status(400).json({ error: 'VALIDATION', details: err.errors });
    }
    res.status(500).json({ error: 'LOGIN_FAILED', message: err?.message ?? 'Erreur de connexion' });
  }
}

export async function refresh(req: Request, res: Response) {
  const { refresh_token } = req.body as { refresh_token?: string };
  if (!refresh_token) return res.status(400).json({ error: 'MISSING_TOKEN' });
  try {
    const { sub } = verifyRefresh(refresh_token);
    const hash = crypto.createHash('sha256').update(refresh_token).digest('hex');
    const rt = await col('refresh_tokens').findOne({
      user_id: sub,
      token_hash: hash,
      revoked: false,
      expires_at: { $gt: new Date() },
    });
    if (!rt) return res.status(401).json({ error: 'REVOKED' });

    const user = await col('users').findOne({ _id: sub, is_active: true });
    if (!user) return res.status(401).json({ error: 'USER_INACTIVE' });
    const role = await col('roles').findOne({ _id: user.role_id });
    if (!role) return res.status(500).json({ error: 'ROLE_NOT_FOUND' });
    const permissions = await loadPermissions(user.role_id);
    res.json({
      access_token: signAccess({
        sub: user._id,
        email: user.email ?? '',
        role: role.code,
        permissions,
      }),
    });
  } catch {
    res.status(401).json({ error: 'INVALID_REFRESH' });
  }
}

export async function logout(req: Request, res: Response) {
  const { refresh_token } = req.body as { refresh_token?: string };
  if (refresh_token) {
    const hash = crypto.createHash('sha256').update(refresh_token).digest('hex');
    await col('refresh_tokens').updateOne({ token_hash: hash }, { $set: { revoked: true } });
  }
  res.json({ ok: true });
}

export async function me(req: Request, res: Response) {
  const user = await col('users').findOne({ _id: req.user!.id });
  if (!user) return res.status(404).json({ error: 'NOT_FOUND' });
  const role = await col('roles').findOne({ _id: user.role_id });
  res.json({
    id: user._id,
    email: user.email ?? null,
    phone: user.phone ?? null,
    full_name: user.full_name,
    department_id: user.department_id ?? null,
    role: role?.code,
  });
}