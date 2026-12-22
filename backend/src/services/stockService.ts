import { v4 as uuid } from 'uuid';
import { col, withTransaction } from '../config/db';
import type { ClientSession } from 'mongodb';

export interface StockOutInput {
  idempotency_key: string;
  medication_id: string;
  quantity: number;
  prescription_id?: string | null;
  movement_type: 'out_rx' | 'out_exceptional' | 'loss' | 'adjustment';
  reason?: string | null;
  user_id: string;
  device_id?: string | null;
}

export async function stockIn(input: {
  idempotency_key: string;
  medication_id: string;
  batch_number: string;
  quantity: number;
  received_at: string;
  expiry_date: string;
  supplier_id?: string | null;
  purchase_price?: number | null;
  user_id: string;
  device_id?: string | null;
}) {
  return withTransaction(async (session) => {
    const exists = await col('stock_movements').findOne({ idempotency_key: input.idempotency_key }, { session });
    if (exists) return { idempotent: true };

    const existingBatch = await col('medication_batches').findOne(
      { medication_id: input.medication_id, batch_number: input.batch_number, expiry_date: input.expiry_date },
      { session }
    );

    let batchId: string;
    if (existingBatch) {
      batchId = existingBatch._id;
      await col('medication_batches').updateOne(
        { _id: batchId },
        { $inc: { quantity_received: input.quantity, quantity_available: input.quantity } },
        { session }
      );
    } else {
      batchId = uuid();
      await col('medication_batches').insertOne(
        {
          _id: batchId,
          medication_id: input.medication_id,
          batch_number: input.batch_number,
          quantity_received: input.quantity,
          quantity_available: input.quantity,
          received_at: input.received_at,
          expiry_date: input.expiry_date,
          supplier_id: input.supplier_id ?? null,
          purchase_price: input.purchase_price ?? null,
        },
        { session }
      );
    }

    await col('stock_movements').insertOne(
      {
        _id: uuid(),
        idempotency_key: input.idempotency_key,
        medication_id: input.medication_id,
        batch_id: batchId,
        movement_type: 'in',
        quantity: input.quantity,
        prescription_id: null,
        reason: null,
        user_id: input.user_id,
        device_id: input.device_id ?? null,
        created_at: new Date(),
      },
      { session }
    );

    return { idempotent: false, batch_id: batchId };
  });
}

export async function stockOutFefo(input: StockOutInput) {
  return withTransaction(async (session) => {
    const exists = await col('stock_movements').findOne({ idempotency_key: input.idempotency_key }, { session });
    if (exists) return { idempotent: true, status: 'already_applied' };

    const today = new Date().toISOString().slice(0, 10);
    const batches = await col('medication_batches')
      .find(
        {
          medication_id: input.medication_id,
          quantity_available: { $gt: 0 },
          expiry_date: { $gte: today },
        },
        { session }
      )
      .sort({ expiry_date: 1 })
      .toArray();

    const totalAvailable = batches.reduce((s, b) => s + b.quantity_available, 0);
    if (totalAvailable < input.quantity) {
      await col('stock_conflicts').insertOne(
        {
          _id: uuid(),
          medication_id: input.medication_id,
          batch_id: null,
          requested_qty: input.quantity,
          available_qty: totalAvailable,
          payload: input,
          resolved: false,
          created_at: new Date(),
        },
        { session }
      );
      await col('notifications').insertOne(
        {
          _id: uuid(),
          role_code: 'admin',
          user_id: null,
          type: 'stock_conflict',
          title: 'Conflit de stock',
          body: `Sortie refusée: demandé ${input.quantity}, dispo ${totalAvailable}`,
          is_read: false,
          created_at: new Date(),
        },
        { session }
      );
      return { idempotent: false, status: 'conflict', available: totalAvailable };
    }

    let remaining = input.quantity;
    for (const b of batches) {
      if (remaining <= 0) break;
      const take = Math.min(b.quantity_available, remaining);

      // Verrouillage optimiste : ne décrémente que si le stock est suffisant
      const resUpdate = await col('medication_batches').updateOne(
        { _id: b._id, quantity_available: { $gte: take } },
        { $inc: { quantity_available: -take } },
        { session }
      );
      if (resUpdate.modifiedCount === 0) {
        // Conflit concurrent → créer conflit
        await col('stock_conflicts').insertOne(
          {
            _id: uuid(),
            medication_id: input.medication_id,
            batch_id: b._id,
            requested_qty: input.quantity,
            available_qty: totalAvailable,
            payload: input,
            resolved: false,
            created_at: new Date(),
          },
          { session }
        );
        return { idempotent: false, status: 'conflict', available: totalAvailable };
      }

      await col('stock_movements').insertOne(
        {
          _id: uuid(),
          idempotency_key: `${input.idempotency_key}:${b._id}`,
          medication_id: input.medication_id,
          batch_id: b._id,
          movement_type: input.movement_type,
          quantity: take,
          prescription_id: input.prescription_id ?? null,
          reason: input.reason ?? null,
          user_id: input.user_id,
          device_id: input.device_id ?? null,
          created_at: new Date(),
        },
        { session }
      );
      remaining -= take;
    }

    if (input.prescription_id) {
      await updatePrescriptionDeliveryStatus(session, input.prescription_id);
    }

    // Alerte stock faible
    const availableAgg = await col('medication_batches')
      .aggregate([
        { $match: { medication_id: input.medication_id, expiry_date: { $gte: today } } },
        { $group: { _id: null, total: { $sum: '$quantity_available' } } },
      ], { session })
      .toArray();
    const total = availableAgg[0]?.total ?? 0;

    const med = await col('medications').findOne({ _id: input.medication_id }, { session });
    if (med && total <= med.min_stock) {
      await col('notifications').insertOne(
        {
          _id: uuid(),
          role_code: 'pharmacist',
          user_id: null,
          type: 'low_stock',
          title: 'Stock faible',
          body: `${med.name}: ${total}`,
          is_read: false,
          created_at: new Date(),
        },
        { session }
      );
    }

    return { idempotent: false, status: 'ok' };
  });
}

async function updatePrescriptionDeliveryStatus(session: ClientSession, prescriptionId: string) {
  const items = await col('prescription_items').find({ prescription_id: prescriptionId }, { session }).toArray();
  let allDelivered = items.length > 0;

  for (const it of items) {
    const moves = await col('stock_movements')
      .find({ prescription_id: prescriptionId, medication_id: it.medication_id, movement_type: 'out_rx' }, { session })
      .toArray();
    const delivered = moves.reduce((s, m) => s + m.quantity, 0);
    if (delivered < it.quantity) allDelivered = false;
  }

  await col('prescriptions').updateOne(
    { _id: prescriptionId },
    { $set: { status: allDelivered ? 'delivered' : 'partially_delivered', updated_at: new Date() } },
    { session }
  );
}

export async function stockLevels(medicationId?: string) {
  const match: any = {};
  if (medicationId) match._id = medicationId;

  const today = new Date().toISOString().slice(0, 10);

  return col('medications').aggregate([
    { $match: match },
    {
      $lookup: {
        from: 'medication_batches',
        let: { medId: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$medication_id', '$$medId'] } } },
          {
            $group: {
              _id: null,
              available: { $sum: { $cond: [{ $gte: ['$expiry_date', today] }, '$quantity_available', 0] } },
              expired: { $sum: { $cond: [{ $lt: ['$expiry_date', today] }, '$quantity_available', 0] } },
            },
          },
        ],
        as: 'agg',
      },
    },
    {
      $project: {
        _id: 1, name: 1, min_stock: 1, unit: 1,
        available: { $ifNull: [{ $arrayElemAt: ['$agg.available', 0] }, 0] },
        expired: { $ifNull: [{ $arrayElemAt: ['$agg.expired', 0] }, 0] },
      },
    },
  ]).toArray();
}