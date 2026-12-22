import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, FileDown } from 'lucide-react';
import { v4 as uuid } from 'uuid';
import { db } from '../../db/database';
import { syncEngine } from '../../sync/SyncEngine';
import { currentUser } from '../../services/auth';
import { formatDate } from '../../utils/format';
import { exportPrescriptionPdf } from '../../utils/pdf';

export function PrescriptionsPage() {
  const { t } = useTranslation();
  const [list, setList] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [medications, setMedications] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    const rxs = await db.prescriptions.toArray();
    const ps = await db.patients.toArray();
    const pmap = new Map(ps.map(p => [p.id, p]));
    setList(rxs.map(r => ({ ...r, patient: pmap.get(r.patient_id) })).sort((a, b) => (b.prescribed_at ?? '').localeCompare(a.prescribed_at ?? '')));
    setPatients(ps);
    setMedications(await db.medications.toArray());
  };
  useEffect(() => { load(); }, []);

  const addItem = () => setItems([...items, { id: uuid(), medication_id: '', dosage: '', frequency: '', duration: '', quantity: 1 }]);

  const updateItem = (idx: number, field: string, value: any) => {
    const copy = [...items]; copy[idx] = { ...copy[idx], [field]: field === 'quantity' ? Number(value) : value }; setItems(copy);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const user = currentUser();
    const rxId = uuid();
    const rx = {
      id: rxId,
      number: `RX-${Date.now().toString().slice(-8)}`,
      patient_id: String(fd.get('patient_id')),
      doctor_id: user?.id ?? '',
      status: 'pending' as const,
      notes: (fd.get('notes') as string) || null,
      prescribed_at: new Date().toISOString(),
      _sync_status: 'pending' as const,
    };
    await db.prescriptions.put(rx);
    for (const it of items) {
      if (!it.medication_id) continue;
      await db.prescription_items.put({ ...it, prescription_id: rxId });
    }
    await syncEngine.enqueue('prescription', 'create', { ...rx, items });
    setShowForm(false); setItems([]);
    load();
  };

  const downloadPdf = async (rx: any) => {
    const ps = await db.patients.get(rx.patient_id);
    const its = await db.prescription_items.where('prescription_id').equals(rx.id).toArray();
    const meds = await db.medications.toArray();
    const mmap = new Map(meds.map(m => [m.id, m]));
    const enriched = its.map(i => ({ ...i, medication_name: mmap.get(i.medication_id)?.name }));
    const user = currentUser();
    await exportPrescriptionPdf(rx, enriched, ps, user?.full_name ?? '');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('prescriptions.title')}</h1>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-nabd-green hover:bg-nabd-greenDark text-white text-sm">
          <Plus size={16} /> {t('prescriptions.new')}
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-start p-3">{t('prescriptions.number')}</th>
              <th className="text-start p-3">{t('prescriptions.patient')}</th>
              <th className="text-start p-3">{t('prescriptions.date')}</th>
              <th className="text-start p-3">{t('prescriptions.status')}</th>
              <th className="text-start p-3">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">{t('common.no_data')}</td></tr>}
            {list.map(r => (
              <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="p-3 font-mono text-xs">{r.number}</td>
                <td className="p-3">{r.patient ? `${r.patient.first_name} ${r.patient.last_name}` : '—'}</td>
                <td className="p-3">{formatDate(r.prescribed_at)}</td>
                <td className="p-3">
                  <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800">{t(`prescriptions.${r.status}`)}</span>
                </td>
                <td className="p-3">
                  <button onClick={() => downloadPdf(r)} className="flex items-center gap-1 text-nabd-green hover:underline text-xs">
                    <FileDown size={14} /> PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowForm(false)}>
          <form onClick={e => e.stopPropagation()} onSubmit={onSubmit}
            className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-3 border border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-bold">{t('prescriptions.new')}</h2>
            <select name="patient_id" required className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="">{t('consultations.patient')}...</option>
              {patients.map(p => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.code})</option>)}
            </select>
            <textarea name="notes" placeholder={t('patients.notes')} rows={2} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-medium text-sm">{t('prescriptions.items')}</div>
                <button type="button" onClick={addItem} className="text-sm text-nabd-green hover:underline">+ Ajouter</button>
              </div>
              {items.map((it, idx) => (
                <div key={it.id} className="grid grid-cols-6 gap-2">
                  <select value={it.medication_id} onChange={e => updateItem(idx, 'medication_id', e.target.value)}
                    className="col-span-2 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                    <option value="">Médicament...</option>
                    {medications.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <input placeholder="Dosage" value={it.dosage} onChange={e => updateItem(idx, 'dosage', e.target.value)} className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                  <input placeholder="Fréquence" value={it.frequency} onChange={e => updateItem(idx, 'frequency', e.target.value)} className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                  <input placeholder="Durée" value={it.duration} onChange={e => updateItem(idx, 'duration', e.target.value)} className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                  <input type="number" min={1} value={it.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700">{t('common.cancel')}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-nabd-green text-white">{t('common.save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}