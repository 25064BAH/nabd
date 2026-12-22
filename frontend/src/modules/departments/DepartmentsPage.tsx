import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { api } from '../../services/api';

export function DepartmentsPage() {
  const { t } = useTranslation();
  const [list, setList] = useState<any[]>([]);
  const load = async () => { const r = await api.get('/admin/departments'); setList(r.data.data); };
  useEffect(() => { load(); }, []);

  const create = async () => {
    const name = prompt('Nom du service'); if (!name) return;
    await api.post('/admin/departments', { name });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('admin.departments')}</h1>
        <button onClick={create} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-nabd-green text-white text-sm"><Plus size={16} /> Ajouter</button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {list.map(d => (
          <div key={d.id} className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
            <div className="font-medium">{d.name}</div>
            {d.name_ar && <div className="text-sm text-slate-500 font-arabic" dir="rtl">{d.name_ar}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}