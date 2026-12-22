import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { consultationSchema } from '../validators/schemas';
import { audit } from '../utils/audit';

export async function list(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Number(req.query.limit ?? 20));
  const skip = (page - 1) * limit;

  const rows = await col('consultations').aggregate([
    { $sort: { consulted_at: -1 } },
    { $skip: skip },
    { $limit: limit },
    { $lookup: { from: 'patients', localField: 'patient_id', foreignField: '_id', as: 'patient' } },
    { $unwind: { path: '$patient', preserveNullAndEmptyArrays: true } },
    { $lookup: { from: 'departments', localField: 'department_id', foreignField: '_id', as: 'department' } },
    { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1, patient_id: 1, doctor_id: 1, department_id: 1, reason: 1,
        clinical_notes: 1, diagnosis: 1, status: 1, consulted_at: 1,
        first_name: '$patient.first_name',
        last_name: '$patient.last_name',
        department: '$department.name',
      },
    },
  ]).toArray();

  res.json({ data: rows, page, limit });
}

export async function create(req: Request, res: Response) {
  const data = consultationSchema.parse(req.body);
  const id = data.id ?? uuid();
  await col('consultations').insertOne({
    _id: id,
    patient_id: data.patient_id,
    doctor_id: req.user!.id,
    department_id: data.department_id ?? null,
    reason: data.reason,
    clinical_notes: data.clinical_notes ?? null,
    diagnosis: data.diagnosis ?? null,
    status: data.status ?? 'open',
    consulted_at: new Date(),
    created_at: new Date(),
    updated_at: new Date(),
  });
  await audit({ userId: req.user!.id, action: 'CONSULTATION_CREATE', entity: 'consultations', entityId: id, newValue: data });
  res.status(201).json({ id });
}

export async function update(req: Request, res: Response) {
  const data = consultationSchema.partial().parse(req.body);
  const old = await col('consultations').findOne({ _id: req.params.id });
  if (!old) return res.status(404).json({ error: 'NOT_FOUND' });
  await col('consultations').updateOne({ _id: req.params.id }, { $set: { ...data, updated_at: new Date() } });
  await audit({ userId: req.user!.id, action: 'CONSULTATION_UPDATE', entity: 'consultations', entityId: req.params.id, oldValue: old, newValue: data });
  res.json({ ok: true });
}