import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { col, withTransaction } from '../config/db';
import { prescriptionSchema } from '../validators/schemas';
import { audit } from '../utils/audit';

export async function list(_req: Request, res: Response) {
  const rows = await col('prescriptions')
    .aggregate([
      { $sort: { prescribed_at: -1 } },
      { $limit: 100 },
      { $lookup: { from: 'patients', localField: 'patient_id', foreignField: '_id', as: 'patient' } },
      { $unwind: { path: '$patient', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'users', localField: 'doctor_id', foreignField: '_id', as: 'doctor' } },
      { $unwind: { path: '$doctor', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          number: 1,
          patient_id: 1,
          doctor_id: 1,
          status: 1,
          prescribed_at: 1,
          first_name: '$patient.first_name',
          last_name: '$patient.last_name',
          doctor: '$doctor.full_name',
        },
      },
    ])
    .toArray();

  res.json({ data: rows });
}

export async function get(req: Request, res: Response) {
  const rx = await col('prescriptions').findOne({ _id: req.params.id });
  if (!rx) return res.status(404).json({ error: 'NOT_FOUND' });

  const items = await col('prescription_items')
    .aggregate([
      { $match: { prescription_id: req.params.id } },
      { $lookup: { from: 'medications', localField: 'medication_id', foreignField: '_id', as: 'med' } },
      { $unwind: { path: '$med', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          prescription_id: 1,
          medication_id: 1,
          dosage: 1,
          frequency: 1,
          duration: 1,
          instructions: 1,
          quantity: 1,
          delivered_qty: 1,
          medication_name: '$med.name',
          form: '$med.form',
          dosage_med: '$med.dosage',
          unit: '$med.unit',
        },
      },
    ])
    .toArray();

  res.json({ ...rx, items });
}

export async function create(req: Request, res: Response) {
  const data = prescriptionSchema.parse(req.body);
  const id = data.id ?? uuid();
  const number = `RX-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 900 + 100)}`;

  await withTransaction(async (session) => {
    await col('prescriptions').insertOne(
      {
        _id: id,
        number,
        patient_id: data.patient_id,
        doctor_id: req.user!.id,
        consultation_id: data.consultation_id ?? null,
        status: data.status ?? 'pending',
        notes: data.notes ?? null,
        prescribed_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      },
      { session }
    );

    const items = data.items.map((it) => ({
      _id: it.id ?? uuid(),
      prescription_id: id,
      medication_id: it.medication_id,
      dosage: it.dosage ?? null,
      frequency: it.frequency ?? null,
      duration: it.duration ?? null,
      instructions: it.instructions ?? null,
      quantity: it.quantity,
      delivered_qty: 0,
    }));

    await col('prescription_items').insertMany(items, { session });
  });

  await audit({
    userId: req.user!.id,
    action: 'PRESCRIPTION_CREATE',
    entity: 'prescriptions',
    entityId: id,
    newValue: data,
  });

  res.status(201).json({ id, number });
}

export async function updateStatus(req: Request, res: Response) {
  const { status } = req.body as { status: string };
  await col('prescriptions').updateOne(
    { _id: req.params.id },
    { $set: { status, updated_at: new Date() } }
  );
  await audit({
    userId: req.user!.id,
    action: 'PRESCRIPTION_STATUS',
    entity: 'prescriptions',
    entityId: req.params.id,
    newValue: { status },
  });
  res.json({ ok: true });
}