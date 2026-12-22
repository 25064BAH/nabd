import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { col } from '../config/db';
import { stockInSchema, stockOutSchema } from '../validators/schemas';
import { stockIn, stockOutFefo, stockLevels } from '../services/stockService';
import { audit } from '../utils/audit';

export async function listMedications(req: Request, res: Response) {
  const q = String(req.query.q ?? '');
  const filter: any = { is_active: true };
  if (q) {
    const rx = new RegExp(q, 'i');
    filter.$or = [{ name: rx }, { dci: rx }];
  }
  const rows = await col('medications').find(filter).sort({ name: 1 }).limit(200).toArray();
  res.json({ data: rows });
}

export async function createMedication(req: Request, res: Response) {
  const b = req.body;
  const id = b.id ?? uuid();
  await col('medications').insertOne({
    _id: id,
    name: b.name,
    dci: b.dci ?? null,
    form: b.form ?? null,
    dosage: b.dosage ?? null,
    category_id: b.category_id ?? null,
    description: b.description ?? null,
    min_stock: b.min_stock ?? 0,
    unit: b.unit ?? 'box',
    is_active: true,
    created_at: new Date(),
  });
  await audit({ userId: req.user!.id, action: 'MEDICATION_CREATE', entity: 'medications', entityId: id, newValue: b });
  res.status(201).json({ id });
}

export async function levels(req: Request, res: Response) {
  res.json({ data: await stockLevels(req.query.medication_id as string | undefined) });
}

export async function batches(req: Request, res: Response) {
  const rows = await col('medication_batches').aggregate([
    { $match: { quantity_available: { $gt: 0 } } },
    { $sort: { expiry_date: 1 } },
    { $lookup: { from: 'medications', localField: 'medication_id', foreignField: '_id', as: 'med' } },
    { $unwind: { path: '$med', preserveNullAndEmptyArrays: true } },
    { $project: { _id: 1, medication_id: 1, batch_number: 1, quantity_received: 1, quantity_available: 1, received_at: 1, expiry_date: 1, medication: '$med.name' } },
  ]).toArray();
  res.json({ data: rows });
}

export async function stockInHandler(req: Request, res: Response) {
  const data = stockInSchema.parse(req.body);
  const result = await stockIn({
    ...data,
    user_id: req.user!.id,
    device_id: req.headers['x-device-id'] as string,
  });
  await audit({ userId: req.user!.id, action: 'STOCK_IN', entity: 'stock_movements', newValue: data });
  res.json(result);
}

export async function stockOutHandler(req: Request, res: Response) {
  const data = stockOutSchema.parse(req.body);
  const result = await stockOutFefo({
    ...data,
    user_id: req.user!.id,
    device_id: req.headers['x-device-id'] as string,
  });
  await audit({ userId: req.user!.id, action: 'STOCK_OUT', entity: 'stock_movements', newValue: data });
  res.json(result);
}

export async function alerts(_req: Request, res: Response) {
  const today = new Date();
  const in60 = new Date(today.getTime() + 60 * 86400000);
  const todayStr = today.toISOString().slice(0, 10);
  const in60Str = in60.toISOString().slice(0, 10);

  const [low, expiring60, expired, conflicts] = await Promise.all([
    col('medications').aggregate([
      { $match: { is_active: true } },
      {
        $lookup: {
          from: 'medication_batches',
          let: { medId: '$_id' },
          pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$medication_id', '$$medId'] }, { $gte: ['$expiry_date', todayStr] }] } } },
            { $group: { _id: null, available: { $sum: '$quantity_available' } } },
          ],
          as: 'agg',
        },
      },
      {
        $project: {
          _id: 1, name: 1, min_stock: 1,
          available: { $ifNull: [{ $arrayElemAt: ['$agg.available', 0] }, 0] },
        },
      },
      { $match: { $expr: { $lte: ['$available', '$min_stock'] } } },
    ]).toArray(),
    col('medication_batches').find({ quantity_available: { $gt: 0 }, expiry_date: { $gte: todayStr, $lte: in60Str } }).toArray(),
    col('medication_batches').find({ quantity_available: { $gt: 0 }, expiry_date: { $lt: todayStr } }).toArray(),
    col('stock_conflicts').find({ resolved: false }).sort({ created_at: -1 }).toArray(),
  ]);

  res.json({ low_stock: low, expiring_60: expiring60, expired, conflicts });
}