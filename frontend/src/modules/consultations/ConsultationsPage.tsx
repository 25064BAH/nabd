import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { v4 as uuid } from 'uuid';
import { db } from '../../db/database';
import { syncEngine } from '../../sync/SyncEngine';
import { currentUser } from '../../services/auth';
import { formatDate } from '../../utils/format';

export function ConsultationsPage() {
  const { t } = useTranslation();
  const [list, setList] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    const cs = await db.consultations.toArray();
    const ps = await db.patients.toArray();
    const pmap = new Map(ps.map(p => [p.id, p]));
    setList(cs.map(c => ({ ...c, patient: pmap.get(c.patient_id) })).sort((a, b) => (b.consulted_at ?? '').localeCompare(a.consulted_at ?? '')));
    setPatients(ps);
    setDepartments(await db.departments.toArray());
  };
  useEffect(() => { load(); }, []);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const user = currentUser();
    const data = {
      id: uuid(),
      patient_id: String(fd.get('patient_id')),
      doctor_id: user?.id ?? '',
      department_id: (fd.get('department_id') as string) || null,
      reason: String(fd.get('reason')),
      clinical_notes: (fd.get('clinical_notes') as string) || null,
      diagnosis: (fd.get('diagnosis') as string) || null,
      status: 'open' as const,
      consulted_at: new Date().toISOString(),
      _sync_status: 'pending' as const,
    };
    await db.consultations.put(data);
    await syncEngine.enqueue('consultation', 'create', data);
    setShowForm(false);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('consultations.title')}</h1>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-nabd-green hover:bg-nabd-greenDark text-white text-sm">
          <Plus size={16} /> {t('consultations.new')}
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-start p-3">{t('consultations.patient')}</th>
              <th className="text-start p-3">{t('consultations.reason')}</th>
              <th className="text-start p-3">{t('consultations.diagnosis')}</th>
              <th className="text-start p-3">{t('prescriptions.date')}</th>
              <th className="text-start p-3">{t('consultations.status')}</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">{t('common.no_data')}</td></tr>}
            {list.map(c => (
              <tr key={c.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="p-3 font-medium">{c.patient ? `${c.patient.first_name} ${c.patient.last_name}` : '—'}</td>
                <td className="p-3">{c.reason}</td>
                <td className="p-3">{c.diagnosis ?? '—'}</td>
                <td className="p-3">{formatDate(c.consulted_at)}</td>
                <td className="p-3">
                  <span className={`text-xs px-2 py-0.5 rounded ${c.status === 'open' ? 'bg-nabd-green/10 text-nabd-green' : 'bg-slate-200 text-slate-700'}`}>
                    {t(`consultations.${c.status}`)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowForm(false)}>
          <form onClick={e => e.stopPropagation()} onSubmit={onSubmit}
            className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-xl space-y-3 border border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-bold">{t('consultations.new')}</h2>
            <select name="patient_id" required className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="">{t('consultations.patient')}...</option>
              {patients.map(p => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.code})</option>)}
            </select>
            <select name="department_id" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="">{t('consultations.department')}...</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <input name="reason" placeholder={t('consultations.reason')} required className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <textarea name="clinical_notes" placeholder={t('consultations.notes')} rows={3} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <input name="diagnosis" placeholder={t('consultations.diagnosis')} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700">{t('common.cancel')}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-nabd-green text-white">{t('consultations.save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}