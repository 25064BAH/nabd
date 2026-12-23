import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { audit } from '../utils/audit';
import { createUserSchema } from '../validators/schemas';
import { parseSpreadsheet, importUsersFromRows } from '../services/excelImportService';
import { generateActivationLink } from './passwordController';

export async function listUsers(_req: Request, res: Response) {
  const rows = await col('users')
    .aggregate([
      { $lookup: { from: 'roles', localField: 'role_id', foreignField: '_id', as: 'role' } },
      { $unwind: { path: '$role', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'departments', localField: 'department_id', foreignField: '_id', as: 'dep' } },
      { $unwind: { path: '$dep', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          email: 1,
          phone: 1,
          full_name: 1,
          is_active: 1,
          role: '$role.code',
          department: '$dep.name',
        },
      },
      { $sort: { full_name: 1 } },
    ])
    .toArray();
  res.json({ data: rows });
}

export async function createUser(req: Request, res: Response) {
  try {
    const parsed = createUserSchema.parse(req.body);

    const email = parsed.email ?? null;
    const phone = parsed.phone ?? null;

    if (email) {
      const existing = await col('users').findOne({ email });
      if (existing) return res.status(409).json({ error: 'EMAIL_ALREADY_EXISTS' });
    }
    if (phone) {
      const existingPhone = await col('users').findOne({ phone });
      if (existingPhone) return res.status(409).json({ error: 'PHONE_ALREADY_EXISTS' });
    }

    const roleDoc = await col('roles').findOne({ code: parsed.role });
    if (!roleDoc) return res.status(400).json({ error: 'UNKNOWN_ROLE' });

    const id = uuid();
    const rawPassword =
      parsed.password && parsed.password.length >= 8
        ? parsed.password
        : crypto.randomBytes(8).toString('hex');

    const hash = await bcrypt.hash(rawPassword, 10);

    await col('users').insertOne({
      _id: id,
      email,
      phone,
      full_name: parsed.full_name,
      password_hash: hash,
      role_id: roleDoc._id,
      department_id: parsed.department_id ?? null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });

    const { link, sent } = await generateActivationLink(
      { _id: id, email, phone, full_name: parsed.full_name },
      24
    );

    await audit({
      userId: req.user!.id,
      action: 'USER_CREATE',
      entity: 'users',
      entityId: id,
      newValue: { email, phone, role: parsed.role },
    });

    res.status(201).json({
      id,
      activation_link: link,
      activation_sent: sent,
      temporary_password: parsed.password ? undefined : rawPassword,
    });
  } catch (err: any) {
    console.error('[CREATE USER ERROR]', err);
    if (err?.name === 'ZodError') {
      return res.status(400).json({ error: 'VALIDATION', details: err.errors });
    }
    res.status(500).json({ error: 'CREATE_USER_FAILED', message: err?.message ?? 'Erreur' });
  }
}

export async function importUsers(req: Request, res: Response) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'FORBIDDEN_ADMIN_ONLY' });
  }

  const file = (req as any).file as { buffer: Buffer; originalname: string } | undefined;
  if (!file) return res.status(400).json({ error: 'FILE_REQUIRED' });

  try {
    const rows = parseSpreadsheet(file.buffer);
    if (!rows.length) return res.status(400).json({ error: 'EMPTY_SPREADSHEET' });

    const result = await importUsersFromRows(rows);

    await audit({
      userId: req.user.id,
      action: 'USERS_IMPORT',
      entity: 'users',
      newValue: {
        total: rows.length,
        created: result.created.length,
        skipped: result.skipped.length,
        errors: result.errors.length,
      },
    });

    res.status(201).json(result);
  } catch (e: any) {
    console.error('[IMPORT USERS ERROR]', e);
    res.status(500).json({ error: 'IMPORT_FAILED', message: e?.message ?? 'Import failed' });
  }
}

export async function deleteUser(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'FORBIDDEN_ADMIN_ONLY' });

  const targetId = req.params.id;
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'CANNOT_DELETE_SELF' });
  }

  const target = await col('users').findOne({ _id: targetId });
  if (!target) return res.status(404).json({ error: 'NOT_FOUND' });

  const role = await col('roles').findOne({ _id: target.role_id });
  if (role?.code === 'admin') {
    const admins = await col('users').countDocuments({
      role_id: target.role_id,
      is_active: true,
      _id: { $ne: targetId },
    });
    if (admins === 0) return res.status(400).json({ error: 'CANNOT_DELETE_LAST_ADMIN' });
  }

  await col('users').deleteOne({ _id: targetId });
  await col('refresh_tokens').updateMany({ user_id: targetId }, { $set: { revoked: true } });

  await audit({
    userId: req.user.id,
    action: 'USER_DELETE',
    entity: 'users',
    entityId: targetId,
    oldValue: { email: target.email, phone: target.phone, full_name: target.full_name },
  });

  res.json({ ok: true });
}

export async function toggleUser(req: Request, res: Response) {
  const u = await col('users').findOne({ _id: req.params.id });
  if (!u) return res.status(404).json({ error: 'NOT_FOUND' });
  await col('users').updateOne(
    { _id: req.params.id },
    { $set: { is_active: !u.is_active, updated_at: new Date() } }
  );
  await audit({ userId: req.user!.id, action: 'USER_TOGGLE', entity: 'users', entityId: req.params.id });
  res.json({ ok: true });
}

export async function resendActivation(req: Request, res: Response) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'FORBIDDEN_ADMIN_ONLY' });
  }

  const user = await col('users').findOne({ _id: req.params.id });
  if (!user) return res.status(404).json({ error: 'NOT_FOUND' });

  const { link, sent } = await generateActivationLink(
    { _id: user._id, email: user.email ?? null, phone: user.phone ?? null, full_name: user.full_name },
    24
  );

  await audit({
    userId: req.user.id,
    action: 'USER_RESEND_ACTIVATION',
    entity: 'users',
    entityId: user._id,
  });

  res.json({ activation_link: link, activation_sent: sent });
}

export async function listDepartments(_req: Request, res: Response) {
  const rows = await col('departments').find({ is_active: { $ne: false } }).sort({ name: 1 }).toArray();
  res.json({ data: rows });
}

export async function createDepartment(req: Request, res: Response) {
  const id = req.body.id ?? uuid();
  await col('departments').insertOne({
    _id: id,
    name: req.body.name,
    name_ar: req.body.name_ar ?? null,
    is_active: true,
    created_at: new Date(),
  });
  await audit({
    userId: req.user!.id,
    action: 'DEPARTMENT_CREATE',
    entity: 'departments',
    entityId: id,
    newValue: req.body,
  });
  res.status(201).json({ id });
}

export async function auditLogs(_req: Request, res: Response) {
  const rows = await col('audit_logs')
    .aggregate([
      { $sort: { created_at: -1 } },
      { $limit: 500 },
      { $lookup: { from: 'users', localField: 'user_id', foreignField: '_id', as: 'u' } },
      { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          action: 1,
          entity: 1,
          entity_id: 1,
          created_at: 1,
          full_name: '$u.full_name',
        },
      },
    ])
    .toArray();
  res.json({ data: rows });
}

export async function notifications(req: Request, res: Response) {
  const user = req.user!;
  const rows = await col('notifications')
    .find({
      $or: [{ user_id: user.id }, { role_code: user.role }, { role_code: null }],
    })
    .sort({ created_at: -1 })
    .limit(100)
    .toArray();

  const unread = rows.filter((n) => !n.is_read).length;

  const unreadMessages = await col('messages').countDocuments({
    read: false,
    $or: [{ to_user_id: user.id }, { to: user.email }],
  });

  res.json({ data: rows, unread_notifications: unread, unread_messages: unreadMessages });
}