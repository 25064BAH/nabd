import * as XLSX from 'xlsx';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { generateActivationLink } from '../controllers/passwordController';
import { isValidEmailSyntax } from '../utils/emailValidator';
import { isValidMauritaniaPhone, formatMauritaniaPhone } from '../utils/phoneValidator';

export interface ImportUserRow {
  email?: string;
  phone?: string;
  full_name?: string;
  role?: string;
  department_id?: string;
  password?: string;
}

export interface ImportResult {
  created: {
    email: string | null;
    phone: string | null;
    role: string;
    activation_link?: string;
    activation_sent?: boolean;
  }[];
  skipped: { email: string; reason: string }[];
  errors: { email: string; error: string }[];
}

const ALLOWED_ROLES = ['admin', 'secretary', 'nurse', 'doctor', 'pharmacist', 'storekeeper'];

export function parseSpreadsheet(buffer: Buffer): ImportUserRow[] {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });

  return raw.map((r): ImportUserRow => {
    const normalized: Record<string, any> = {};
    for (const [k, v] of Object.entries(r)) normalized[String(k).trim().toLowerCase()] = v;

    return {
      email: normalized['email'] ? String(normalized['email']).trim().toLowerCase() : undefined,
      phone: normalized['phone'] ? String(normalized['phone']).trim() : undefined,
      full_name: String(normalized['full_name'] ?? '').trim(),
      role: String(normalized['role'] ?? '').trim().toLowerCase(),
      department_id: normalized['department_id'] ? String(normalized['department_id']).trim() : undefined,
      password: normalized['password'] ? String(normalized['password']) : undefined,
    };
  });
}

export async function importUsersFromRows(rows: ImportUserRow[]): Promise<ImportResult> {
  const result: ImportResult = { created: [], skipped: [], errors: [] };

  for (const row of rows) {
    const email = (row.email ?? '').trim().toLowerCase() || undefined;
    const rawPhone = (row.phone ?? '').trim() || undefined;
    const fullName = String(row.full_name ?? '').trim();
    const roleCode = String(row.role ?? '').trim().toLowerCase();

    if (!fullName || !roleCode || (!email && !rawPhone)) {
      result.errors.push({ email: email ?? rawPhone ?? '?', error: 'MISSING_FIELDS' });
      continue;
    }

    if (email && !isValidEmailSyntax(email)) {
      result.errors.push({ email, error: 'INVALID_EMAIL_SYNTAX' });
      continue;
    }

    let phone: string | undefined;
    if (rawPhone) {
      if (!isValidMauritaniaPhone(rawPhone)) {
        result.errors.push({ email: email ?? rawPhone, error: 'INVALID_PHONE_NUMBER' });
        continue;
      }
      phone = formatMauritaniaPhone(rawPhone);
    }

    if (!ALLOWED_ROLES.includes(roleCode)) {
      result.errors.push({ email: email ?? phone ?? '?', error: `UNKNOWN_ROLE(${roleCode})` });
      continue;
    }

    if (email && (await col('users').findOne({ email }))) {
      result.skipped.push({ email, reason: 'ALREADY_EXISTS' });
      continue;
    }
    if (phone && (await col('users').findOne({ phone }))) {
      result.skipped.push({ email: phone, reason: 'PHONE_ALREADY_EXISTS' });
      continue;
    }

    const roleDoc = await col('roles').findOne({ code: roleCode });
    if (!roleDoc) {
      result.errors.push({ email: email ?? phone ?? '?', error: `ROLE_NOT_FOUND(${roleCode})` });
      continue;
    }

    const id = uuid();
    const tempPassword =
      row.password && row.password.length >= 8
        ? row.password
        : crypto.randomBytes(16).toString('hex');
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    await col('users').insertOne({
      _id: id,
      email: email ?? null,
      phone: phone ?? null,
      full_name: fullName,
      password_hash: passwordHash,
      role_id: roleDoc._id,
      department_id: row.department_id ?? null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });

    const { link, sent } = await generateActivationLink(
      { _id: id, email: email ?? null, phone: phone ?? null, full_name: fullName },
      24
    );

    result.created.push({
      email: email ?? null,
      phone: phone ?? null,
      role: roleCode,
      activation_link: link,
      activation_sent: sent,
    });
  }

  return result;
}