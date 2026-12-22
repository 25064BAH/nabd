import * as XLSX from 'xlsx';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';

export interface ImportUserRow {
  email?: string;
  full_name?: string;
  role?: string;
  phone?: string;
  department_id?: string;
  password?: string;
}

export interface ImportResult {
  created: { email: string; password: string; role: string }[];
  skipped: { email: string; reason: string }[];
  errors: { email: string; error: string }[];
}

const ALLOWED_ROLES = ['admin', 'secretary', 'nurse', 'doctor', 'pharmacist', 'storekeeper'];

/** Extrait les lignes d'un buffer Excel/ODS/CSV. */
export function parseSpreadsheet(buffer: Buffer): ImportUserRow[] {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });

  return raw.map((r): ImportUserRow => {
    const normalized: Record<string, any> = {};
    for (const [k, v] of Object.entries(r)) {
      normalized[String(k).trim().toLowerCase()] = v;
    }

    const emailVal = normalized['email'];
    const fullNameVal = normalized['full_name'] ?? normalized['nom'] ?? normalized['name'];
    const roleVal = normalized['role'] ?? normalized['rôle'];
    const phoneVal = normalized['phone'] ?? normalized['téléphone'];
    const deptVal = normalized['department_id'] ?? normalized['service'];
    const pwdVal = normalized['password'] ?? normalized['mot_de_passe'];

    return {
      email: emailVal != null ? String(emailVal).trim().toLowerCase() : '',
      full_name: fullNameVal != null ? String(fullNameVal).trim() : '',
      role: roleVal != null ? String(roleVal).trim().toLowerCase() : '',
      phone: phoneVal != null && String(phoneVal).trim() !== '' ? String(phoneVal).trim() : undefined,
      department_id: deptVal != null && String(deptVal).trim() !== '' ? String(deptVal).trim() : undefined,
      password: pwdVal != null ? String(pwdVal) : '',
    };
  });
}

export async function importUsersFromRows(rows: ImportUserRow[]): Promise<ImportResult> {
  const result: ImportResult = { created: [], skipped: [], errors: [] };

  for (const row of rows) {
    const email = (row.email ?? '').trim().toLowerCase();
    const fullName = String(row.full_name ?? '').trim();
    const roleCode = String(row.role ?? '').trim().toLowerCase();

    if (!email || !fullName || !roleCode) {
      result.errors.push({ email: email || '?', error: 'MISSING_FIELDS' });
      continue;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(email)) {
      result.errors.push({ email, error: 'INVALID_EMAIL_SYNTAX' });
      continue;
    }

    if (!ALLOWED_ROLES.includes(roleCode)) {
      result.errors.push({ email, error: `UNKNOWN_ROLE(${roleCode})` });
      continue;
    }

    const existing = await col('users').findOne({ email });
    if (existing) {
      result.skipped.push({ email, reason: 'ALREADY_EXISTS' });
      continue;
    }

    const roleDoc = await col('roles').findOne({ code: roleCode });
    if (!roleDoc) {
      result.errors.push({ email, error: `ROLE_NOT_FOUND(${roleCode})` });
      continue;
    }

    const password =
      row.password && String(row.password).length >= 8
        ? String(row.password)
        : `Nabd@${Math.floor(100000 + Math.random() * 900000)}`;

    const passwordHash = await bcrypt.hash(password, 10);

    await col('users').insertOne({
      _id: uuid(),
      email,
      full_name: fullName,
      password_hash: passwordHash,
      role_id: roleDoc._id,
      department_id: row.department_id ?? null,
      phone: row.phone ?? null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });

    result.created.push({ email, password, role: roleCode });
  }

  return result;
}