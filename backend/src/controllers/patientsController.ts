import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { patientSchema } from '../validators/schemas';
import { audit } from '../utils/audit';

export async function list(req: Request, res: Response) {
  const q = String(req.query.q ?? '');
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Number(req.query.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: any = { is_archived: { $ne: true } };
  if (q) {
    const rx = new RegExp(q, 'i');
    filter.$or = [{ first_name: rx }, { last_name: rx }, { code: rx }, { phone: rx }];
  }

  const [rows, total] = await Promise.all([
    col('patients').find(filter).sort({ created_at: -1 }).skip(skip).limit(limit).toArray(),
    col('patients').countDocuments(filter),
  ]);
  res.json({ data: rows, total, page, limit });
}

export async function get(req: Request, res: Response) {
  const patient = await col('patients').findOne({ _id: req.params.id });
  if (!patient) return res.status(404).json({ error: 'NOT_FOUND' });
  const [consultations, prescriptions] = await Promise.all([
    col('consultations').find({ patient_id: req.params.id }).sort({ consulted_at: -1 }).toArray(),
    col('prescriptions').find({ patient_id: req.params.id }).sort({ prescribed_at: -1 }).toArray(),
  ]);
  res.json({ ...patient, consultations, prescriptions });
}

export async function create(req: Request, res: Response) {
  const data = patientSchema.parse(req.body);
  const id = data.id ?? uuid();
  const code = `P-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;
  await col('patients').insertOne({
    _id: id,
    code,
    first_name: data.first_name,
    last_name: data.last_name,
    gender: data.gender,
    birth_date: data.birth_date ?? null,
    phone: data.phone ?? null,
    address: data.address ?? null,
    allergies: data.allergies ?? null,
    medical_history: data.medical_history ?? null,
    notes: data.notes ?? null,
    is_archived: false,
    created_at: new Date(),
    updated_at: new Date(),
  });
  await audit({ userId: req.user!.id, action: 'PATIENT_CREATE', entity: 'patients', entityId: id, newValue: data });
  res.status(201).json({ id, code });
}

export async function update(req: Request, res: Response) {
  const data = patientSchema.partial().parse(req.body);
  const old = await col('patients').findOne({ _id: req.params.id });
  if (!old) return res.status(404).json({ error: 'NOT_FOUND' });
  await col('patients').updateOne({ _id: req.params.id }, { $set: { ...data, updated_at: new Date() } });
  await audit({ userId: req.user!.id, action: 'PATIENT_UPDATE', entity: 'patients', entityId: req.params.id, oldValue: old, newValue: data });
  res.json({ ok: true });
}

export async function archive(req: Request, res: Response) {
  await col('patients').updateOne({ _id: req.params.id }, { $set: { is_archived: true, updated_at: new Date() } });
  await audit({ userId: req.user!.id, action: 'PATIENT_ARCHIVE', entity: 'patients', entityId: req.params.id });
  res.json({ ok: true });
}