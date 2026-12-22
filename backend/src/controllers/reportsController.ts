import { Request, Response } from 'express';
import { col } from '../config/db';
import { reportQuerySchema } from '../validators/schemas';

function toCsv(rows: any[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (v: any) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
}

function parseRealDate(input: string, fieldName: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const err: any = new Error(`${fieldName}_INVALID_FORMAT`);
    err.status = 400;
    err.code = `${fieldName}_INVALID_FORMAT`;
    throw err;
  }
  const [y, m, d] = input.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    const err: any = new Error(`${fieldName}_INVALID_DATE`);
    err.status = 400;
    err.code = `${fieldName}_INVALID_DATE`;
    throw err;
  }
  return date;
}

export async function report(req: Request, res: Response) {
  const type = req.params.type;
  const query = reportQuerySchema.parse(req.query);
  const format = query.format ?? 'json';

  let startDate: Date | null = null;
  let endDate: Date | null = null;

  if (query.start) startDate = parseRealDate(query.start, 'START_DATE');
  if (query.end) endDate = parseRealDate(query.end, 'END_DATE');

  // Seule règle de cohérence : start <= end
  if (startDate && endDate && startDate.getTime() > endDate.getTime()) {
    return res.status(400).json({ error: 'START_DATE_AFTER_END_DATE' });
  }

  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  let rows: any[] = [];

  if (type === 'patients') {
    rows = await col('patients')
      .find({ is_archived: { $ne: true } })
      .project({ _id: 0, code: 1, first_name: 1, last_name: 1, gender: 1, phone: 1, created_at: 1 })
      .toArray();
  } else if (type === 'consultations') {
    const match: any = {};
    if (startDate || endDate) {
      match.consulted_at = {};
      if (startDate) match.consulted_at.$gte = startDate;
      if (endDate) match.consulted_at.$lt = new Date(endDate.getTime() + 86400000);
    }
    rows = await col('consultations')
      .aggregate([
        { $match: match },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$consulted_at', timezone: 'Africa/Nouakchott' } }, total: { $sum: 1 } } },
        { $sort: { _id: -1 } },
        { $project: { _id: 0, d: '$_id', total: 1 } },
      ])
      .toArray();
  } else if (type === 'consultations_by_department') {
    rows = await col('consultations')
      .aggregate([
        { $group: { _id: '$department_id', total: { $sum: 1 } } },
        { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'd' } },
        { $unwind: { path: '$d', preserveNullAndEmptyArrays: true } },
        { $project: { _id: 0, department: { $ifNull: ['$d.name', '—'] }, total: 1 } },
        { $sort: { total: -1 } },
      ])
      .toArray();
  } else if (type === 'stock') {
    rows = await col('medications')
      .aggregate([
        { $lookup: { from: 'medication_batches', localField: '_id', foreignField: 'medication_id', as: 'b' } },
        {
          $project: {
            _id: 0,
            name: 1,
            min_stock: 1,
            available: { $sum: '$b.quantity_available' },
          },
        },
      ])
      .toArray();
  } else if (type === 'expiring') {
    const in60 = new Date(now.getTime() + 60 * 86400000).toISOString().slice(0, 10);
    const todayStr = todayUtc.toISOString().slice(0, 10);
    rows = await col('medication_batches')
      .aggregate([
        { $match: { quantity_available: { $gt: 0 }, expiry_date: { $gte: todayStr, $lte: in60 } } },
        { $lookup: { from: 'medications', localField: 'medication_id', foreignField: '_id', as: 'm' } },
        { $unwind: { path: '$m', preserveNullAndEmptyArrays: true } },
        { $project: { _id: 0, medication: '$m.name', batch_number: 1, expiry_date: 1, quantity_available: 1 } },
      ])
      .toArray();
  } else if (type === 'stock_movements') {
    const match: any = {};
    if (startDate || endDate) {
      match.created_at = {};
      if (startDate) match.created_at.$gte = startDate;
      if (endDate) match.created_at.$lt = new Date(endDate.getTime() + 86400000);
    }
    rows = await col('stock_movements')
      .aggregate([
        { $match: match },
        { $sort: { created_at: -1 } },
        { $limit: 1000 },
        { $lookup: { from: 'medications', localField: 'medication_id', foreignField: '_id', as: 'm' } },
        { $unwind: { path: '$m', preserveNullAndEmptyArrays: true } },
        { $lookup: { from: 'users', localField: 'user_id', foreignField: '_id', as: 'u' } },
        { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            created_at: 1,
            medication: '$m.name',
            movement_type: 1,
            quantity: 1,
            user: '$u.full_name',
          },
        },
      ])
      .toArray();
  } else {
    return res.status(400).json({ error: 'UNKNOWN_REPORT' });
  }

  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="nabd-${type}.csv"`);
    return res.send('\uFEFF' + toCsv(rows));
  }
  res.json({ data: rows });
}