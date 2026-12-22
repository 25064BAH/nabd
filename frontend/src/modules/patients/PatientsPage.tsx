import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Edit, Archive } from 'lucide-react';
import { db } from '../../db/database';
import { syncEngine } from '../../sync/SyncEngine';
import { v4 as uuid } from 'uuid';
import type { Patient } from '../../types';
import { computeAge, formatDate } from '../../utils/format';

export function PatientsPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [list, setList] = useState<Patient[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);

  const load = async () => {
    const all = await db.patients.toArray();
    const filtered = q ? all.filter(p =>
      `${p.first_name} ${p.last_name} ${p.code} ${p.phone ?? ''}`.toLowerCase().includes(q.toLowerCase())
    ) : all;
    setList(filtered.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')));
  };
  useEffect(() => { load(); }, [q]);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      id: editing?.id ?? uuid(),
      code: editing?.code ?? `P-${Date.now().toString().slice(-6)}`,
      first_name: String(fd.get('first_name') || ''),
      last_name: String(fd.get('last_name') || ''),
      gender: (String(fd.get('gender')) as 'M' | 'F') || 'M',
      birth_date: (fd.get('birth_date') as string) || null,
      phone: (fd.get('phone') as string) || null,
      address: (fd.get('address') as string) || null,
      allergies: (fd.get('allergies') as string) || null,
      medical_history: (fd.get('medical_history') as string) || null,
      notes: (fd.get('notes') as string) || null,
      created_at: editing?.created_at ?? new Date().toISOString(),
      _sync_status: 'pending' as const,
    };
    await db.patients.put(data);
    await syncEngine.enqueue('patient', editing ? 'update' : 'create', data);
    setShowForm(false); setEditing(null);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t('patients.title')}</h1>
        <div className="flex gap-2">
          <div className="relative">
            <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('patients.search')}
              className="ps-9 pe-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-nabd-green" />
          </div>
          <button onClick={() => { setEditing(null); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-nabd-green hover:bg-nabd-greenDark text-white text-sm">
            <Plus size={16} /> {t('patients.add')}
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-start p-3">{t('patients.code')}</th>
              <th className="text-start p-3">{t('patients.last_name')}</th>
              <th className="text-start p-3">{t('patients.first_name')}</th>
              <th className="text-start p-3">{t('patients.gender')}</th>
              <th className="text-start p-3">{t('patients.age')}</th>
              <th className="text-start p-3">{t('patients.phone')}</th>
              <th className="text-start p-3">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-slate-500">{t('common.no_data')}</td></tr>}
            {list.map(p => (
              <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="p-3 font-mono text-xs">{p.code}</td>
                <td className="p-3 font-medium">{p.last_name}</td>
                <td className="p-3">{p.first_name}</td>
                <td className="p-3">{p.gender === 'M' ? t('patients.male') : t('patients.female')}</td>
                <td className="p-3">{computeAge(p.birth_date) ?? '—'}</td>
                <td className="p-3">{p.phone ?? '—'}</td>
                <td className="p-3">
                  <div className="flex gap-2 items-center">
                    <button onClick={() => { setEditing(p); setShowForm(true); }} className="text-blue-600 hover:underline"><Edit size={15} /></button>
                    <button onClick={() => nav(`/patients/${p.id}`)} className="text-nabd-green hover:underline text-xs">Dossier</button>
                    {p._sync_status === 'pending' && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">sync</span>}
                  </div>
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
            <h2 className="text-lg font-bold">{editing ? t('patients.edit') : t('patients.add')}</h2>
            <div className="grid grid-cols-2 gap-3">
              <input name="last_name" defaultValue={editing?.last_name} placeholder={t('patients.last_name')} required className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="first_name" defaultValue={editing?.first_name} placeholder={t('patients.first_name')} required className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <select name="gender" defaultValue={editing?.gender ?? 'M'} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                <option value="M">{t('patients.male')}</option>
                <option value="F">{t('patients.female')}</option>
              </select>
              <input name="birth_date" type="date" defaultValue={editing?.birth_date ?? ''} placeholder={t('patients.birth_date')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="phone" defaultValue={editing?.phone ?? ''} placeholder={t('patients.phone')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="address" defaultValue={editing?.address ?? ''} placeholder={t('patients.address')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <textarea name="allergies" defaultValue={editing?.allergies ?? ''} placeholder={t('patients.allergies')} rows={2} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <textarea name="medical_history" defaultValue={editing?.medical_history ?? ''} placeholder={t('patients.history')} rows={3} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <textarea name="notes" defaultValue={editing?.notes ?? ''} placeholder={t('patients.notes')} rows={2} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700">{t('common.cancel')}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-nabd-green text-white">{t('patients.save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}