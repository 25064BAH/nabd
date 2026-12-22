import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { syncBatchSchema } from '../validators/schemas';
import { stockOutFefo, stockIn } from '../services/stockService';
import { audit } from '../utils/audit';

export async function push(req: Request, res: Response) {
  const body = syncBatchSchema.parse(req.body);
  const results: any[] = [];

  for (const op of body.operations) {
    const existing = await col('sync_queue').findOne({ idempotency_key: op.idempotency_key });
    if (existing && existing.status === 'applied') {
      results.push({ idempotency_key: op.idempotency_key, status: 'already_applied' });
      continue;
    }

    try {
      await col('sync_queue').updateOne(
        { idempotency_key: op.idempotency_key },
        {
          $setOnInsert: {
            _id: uuid(),
            idempotency_key: op.idempotency_key,
            device_id: body.device_id,
            user_id: req.user!.id,
            entity: op.entity,
            operation: op.operation,
            payload: op.payload,
            status: 'pending',
            client_created_at: new Date(op.client_created_at),
            created_at: new Date(),
          },
        },
        { upsert: true }
      );
    } catch { /* ignore */ }

    let result: any = { idempotency_key: op.idempotency_key };

    try {
      if (op.entity === 'patient' && op.operation === 'create') {
        const p = op.payload;
        const id = p.id ?? uuid();
        await col('patients').updateOne(
          { _id: id },
          {
            $set: {
              code: p.code ?? `P-${Date.now()}`,
              first_name: p.first_name,
              last_name: p.last_name,
              gender: p.gender,
              birth_date: p.birth_date ?? null,
              phone: p.phone ?? null,
              address: p.address ?? null,
              allergies: p.allergies ?? null,
              medical_history: p.medical_history ?? null,
              notes: p.notes ?? null,
              is_archived: false,
              updated_at: new Date(),
            },
            $setOnInsert: { created_at: new Date() },
          },
          { upsert: true }
        );
        result = { ...result, status: 'applied', server_id: id };
      } else if (op.entity === 'consultation' && op.operation === 'create') {
        const c = op.payload;
        const id = c.id ?? uuid();
        await col('consultations').updateOne(
          { _id: id },
          {
            $set: {
              patient_id: c.patient_id,
              doctor_id: req.user!.id,
              department_id: c.department_id ?? null,
              reason: c.reason,
              clinical_notes: c.clinical_notes ?? null,
              diagnosis: c.diagnosis ?? null,
              status: 'open',
              updated_at: new Date(),
            },
            $setOnInsert: { consulted_at: new Date(), created_at: new Date() },
          },
          { upsert: true }
        );
        result = { ...result, status: 'applied', server_id: id };
      } else if (op.entity === 'prescription' && op.operation === 'create') {
        const rx = op.payload;
        const id = rx.id ?? uuid();
        await col('prescriptions').updateOne(
          { _id: id },
          {
            $set: {
              number: rx.number ?? `RX-${Date.now()}`,
              patient_id: rx.patient_id,
              doctor_id: req.user!.id,
              consultation_id: rx.consultation_id ?? null,
              status: rx.status ?? 'pending',
              notes: rx.notes ?? null,
              updated_at: new Date(),
            },
            $setOnInsert: { prescribed_at: new Date(), created_at: new Date() },
          },
          { upsert: true }
        );
        for (const it of rx.items ?? []) {
          await col('prescription_items').updateOne(
            { _id: it.id ?? uuid() },
            {
              $set: {
                prescription_id: id,
                medication_id: it.medication_id,
                dosage: it.dosage ?? null,
                frequency: it.frequency ?? null,
                duration: it.duration ?? null,
                instructions: it.instructions ?? null,
                quantity: it.quantity,
              },
              $setOnInsert: { delivered_qty: 0 },
            },
            { upsert: true }
          );
        }
        result = { ...result, status: 'applied', server_id: id };
      } else if (op.entity === 'stock_in') {
        const r = await stockIn({ ...op.payload, idempotency_key: op.idempotency_key, user_id: req.user!.id, device_id: body.device_id });
        result = { ...result, status: r.idempotent ? 'already_applied' : 'applied' };
      } else if (op.entity === 'stock_out') {
        const r = await stockOutFefo({ ...op.payload, idempotency_key: op.idempotency_key, user_id: req.user!.id, device_id: body.device_id });
        result = { ...result, status: r.status === 'conflict' ? 'conflict' : (r.idempotent ? 'already_applied' : 'applied') };
      } else {
        result = { ...result, status: 'failed', error: 'UNSUPPORTED_ENTITY' };
      }

      if (result.status === 'applied' || result.status === 'already_applied') {
        await col('sync_queue').updateOne({ idempotency_key: op.idempotency_key }, { $set: { status: 'applied', synced_at: new Date() } });
      } else if (result.status === 'conflict') {
        await col('sync_queue').updateOne({ idempotency_key: op.idempotency_key }, { $set: { status: 'conflict', synced_at: new Date() } });
      } else {
        await col('sync_queue').updateOne({ idempotency_key: op.idempotency_key }, { $set: { status: 'failed', error_message: result.error ?? 'ERROR' } });
      }
    } catch (e: any) {
      await col('sync_queue').updateOne({ idempotency_key: op.idempotency_key }, { $set: { status: 'failed', error_message: e.message } });
      result = { ...result, status: 'failed', error: e.message };
    }

    results.push(result);
  }

  await audit({ userId: req.user!.id, action: 'SYNC_PUSH', entity: 'sync_queue', deviceId: body.device_id, newValue: { count: body.operations.length } });
  res.json({ results, server_time: new Date().toISOString() });
}

export async function pull(req: Request, res: Response) {
  const since = new Date((req.query.since as string) ?? '1970-01-01');

  const [patients, consultations, prescriptions, items, medications, batches, departments] = await Promise.all([
    col('patients').find({ updated_at: { $gte: since } }).toArray(),
    col('consultations').find({ updated_at: { $gte: since } }).toArray(),
    col('prescriptions').find({ updated_at: { $gte: since } }).toArray(),
    col('prescription_items').find({}).toArray(),
    col('medications').find({ is_active: true }).toArray(),
    col('medication_batches').find({ quantity_available: { $gte: 0 } }).toArray(),
    col('departments').find({ is_active: true }).toArray(),
  ]);

  res.json({
    server_time: new Date().toISOString(),
    patients, consultations, prescriptions, prescription_items: items,
    medications, medication_batches: batches, departments,
  });
}