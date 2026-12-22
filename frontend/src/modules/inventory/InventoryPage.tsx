import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../../db/database';
import { formatDate } from '../../utils/format';

export function InventoryPage() {
  const { t } = useTranslation();
  const [levels, setLevels] = useState<any[]>([]);
  const [expiring, setExpiring] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const meds = await db.medications.toArray();
      const batches = await db.medication_batches.toArray();
      const now = new Date();
      const in60 = new Date(now.getTime() + 60 * 86400000);
      const lv = meds.map(m => {
        const bs = batches.filter(b => b.medication_id === m.id && new Date(b.expiry_date) >= now);
        const avail = bs.reduce((s, b) => s + b.quantity_available, 0);
        const status = avail === 0 ? 'rupture' : avail <= m.min_stock ? 'low' : 'ok';
        return { ...m, available: avail, status };
      });
      setLevels(lv);
      const exp = batches.filter(b => b.quantity_available > 0 && new Date(b.expiry_date) < in60 && new Date(b.expiry_date) >= now);
      setExpiring(exp);
    })();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('nav.inventory')}</h1>
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-start p-3">Médicament</th>
              <th className="text-start p-3">{t('pharmacy.min_stock')}</th>
              <th className="text-start p-3">Stock disponible</th>
              <th className="text-start p-3">{t('consultations.status')}</th>
            </tr>
          </thead>
          <tbody>
            {levels.map(m => (
              <tr key={m.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="p-3 font-medium">{m.name}</td>
                <td className="p-3">{m.min_stock}</td>
                <td className="p-3">{m.available}</td>
                <td className="p-3">
                  {m.status === 'rupture' && <span className="text-xs px-2 py-0.5 rounded bg-nabd-red/10 text-nabd-red">{t('pharmacy.rupture')}</span>}
                  {m.status === 'low' && <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800">{t('pharmacy.low_stock')}</span>}
                  {m.status === 'ok' && <span className="text-xs px-2 py-0.5 rounded bg-nabd-green/10 text-nabd-green">OK</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="text-lg font-bold mb-2">{t('pharmacy.expiring_60')}</h2>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="text-start p-3">{t('pharmacy.batch')}</th>
                <th className="text-start p-3">{t('pharmacy.expiry')}</th>
                <th className="text-start p-3">{t('pharmacy.quantity')}</th>
              </tr>
            </thead>
            <tbody>
              {expiring.length === 0 && <tr><td colSpan={3} className="p-6 text-center text-slate-500">{t('common.no_data')}</td></tr>}
              {expiring.map(b => (
                <tr key={b.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="p-3 font-mono text-xs">{b.batch_number}</td>
                  <td className="p-3 text-amber-700">{formatDate(b.expiry_date)}</td>
                  <td className="p-3">{b.quantity_available}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}