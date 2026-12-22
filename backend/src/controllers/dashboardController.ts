import { Request, Response } from 'express';
import { col } from '../config/db';

export async function stats(_req: Request, res: Response) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const startToday = new Date(todayStr + 'T00:00:00.000Z');
  const in60 = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
  const since30 = new Date(Date.now() - 30 * 86400000).toISOString();

  const [
    patients, consultations, consultationsToday, medications,
    pendingRx, activeUsers, expiring,
    stockAgg, consultTrend, byDepartment, medConsumption,
  ] = await Promise.all([
    col('patients').countDocuments({ is_archived: { $ne: true } }),
    col('consultations').countDocuments({}),
    col('consultations').countDocuments({ consulted_at: { $gte: startToday } }),
    col('medications').countDocuments({ is_active: true }),
    col('prescriptions').countDocuments({ status: { $in: ['pending', 'partially_delivered'] } }),
    col('users').countDocuments({ is_active: true }),
    col('medication_batches').countDocuments({ quantity_available: { $gt: 0 }, expiry_date: { $gte: todayStr, $lte: in60 } }),
    col('medications').aggregate([
      { $match: { is_active: true } },
      {
        $lookup: {
          from: 'medication_batches',
          let: { medId: '$_id' },
          pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$medication_id', '$$medId'] }, { $gte: ['$expiry_date', todayStr] }] } } },
            { $group: { _id: null, avail: { $sum: '$quantity_available' } } },
          ],
          as: 'agg',
        },
      },
      {
        $project: {
          min_stock: 1,
          avail: { $ifNull: [{ $arrayElemAt: ['$agg.avail', 0] }, 0] },
        },
      },
      {
        $group: {
          _id: null,
          rupture: { $sum: { $cond: [{ $eq: ['$avail', 0] }, 1, 0] } },
          low_stock: { $sum: { $cond: [{ $and: [{ $gt: ['$avail', 0] }, { $lte: ['$avail', '$min_stock'] }] }, 1, 0] } },
        },
      },
    ]).toArray(),
    col('consultations').aggregate([
      { $match: { consulted_at: { $gte: new Date(since30) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$consulted_at' } }, total: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', total: 1 } },
    ]).toArray(),
    col('consultations').aggregate([
      { $group: { _id: '$department_id', value: { $sum: 1 } } },
      { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'd' } },
      { $unwind: { path: '$d', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, name: { $ifNull: ['$d.name', '—'] }, value: 1 } },
    ]).toArray(),
    col('stock_movements').aggregate([
      { $match: { movement_type: 'out_rx' } },
      { $group: { _id: '$medication_id', total: { $sum: '$quantity' } } },
      { $sort: { total: -1 } },
      { $limit: 8 },
      { $lookup: { from: 'medications', localField: '_id', foreignField: '_id', as: 'm' } },
      { $unwind: { path: '$m', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, name: '$m.name', total: 1 } },
    ]).toArray(),
  ]);

  const stock = stockAgg[0] ?? { rupture: 0, low_stock: 0 };

  res.json({
    patients,
    consultations,
    consultations_today: consultationsToday,
    medications,
    stock_rupture: stock.rupture,
    stock_low: stock.low_stock,
    expiring,
    pending_prescriptions: pendingRx,
    active_users: activeUsers,
    charts: {
      consult_trend: consultTrend,
      by_department: byDepartment,
      med_consumption: medConsumption,
    },
  });
}