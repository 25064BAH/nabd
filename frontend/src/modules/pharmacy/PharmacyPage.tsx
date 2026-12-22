import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { v4 as uuid } from 'uuid';
import { Plus, PackagePlus, PackageMinus } from 'lucide-react';
import { db } from '../../db/database';
import { syncEngine } from '../../sync/SyncEngine';
import { currentUser } from '../../services/auth';
import { formatDate } from '../../utils/format';

export function PharmacyPage() {
  const { t } = useTranslation();
  const [meds, setMeds] = useState<any[]>([]);
  const [showForm, setShowForm] = useState<'med' | 'in' | 'out' | null>(null);
  const [selectedMed, setSelectedMed] = useState<any>(null);

  const load = async () => setMeds(await db.medications.toArray());
  useEffect(() => { load(); }, []);

  const submitMed = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const med = {
      id: uuid(),
      name: String(fd.get('name')),
      dci: (fd.get('dci') as string) || null,
      form: (fd.get('form') as string) || null,
      dosage: (fd.get('dosage') as string) || null,
      min_stock: Number(fd.get('min_stock') || 0),
      unit: String(fd.get('unit') || 'box'),
      description: (fd.get('description') as string) || null,
    };
    await db.medications.put(med);
    setShowForm(null); load();
  };

  const submitIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      medication_id: selectedMed.id,
      batch_number: String(fd.get('batch_number')),
      quantity: Number(fd.get('quantity')),
      received_at: String(fd.get('received_at')),
      expiry_date: String(fd.get('expiry_date')),
      purchase_price: fd.get('purchase_price') ? Number(fd.get('purchase_price')) : null,
    };
    const idempotency_key = `stock_in:${selectedMed.id}:${payload.batch_number}:${Date.now()}`;
    // Optimistic local batch
    await db.medication_batches.put({
      id: uuid(), medication_id: selectedMed.id, batch_number: payload.batch_number,
      quantity_received: payload.quantity, quantity_available: payload.quantity,
      received_at: payload.received_at, expiry_date: payload.expiry_date,
    });
    await syncEngine.enqueue('stock_in', 'create', { ...payload, idempotency_key });
    setShowForm(null); load();
  };

  const submitOut = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      medication_id: selectedMed.id,
      quantity: Number(fd.get('quantity')),
      movement_type: String(fd.get('movement_type')) as any,
      reason: (fd.get('reason') as string) || null,
    };
    const idempotency_key = `stock_out:${selectedMed.id}:${Date.now()}:${uuid()}`;
    await syncEngine.enqueue('stock_out', 'create', { ...payload, idempotency_key });
    setShowForm(null); load();
  };

  const stockAvailable = async (medId: string) => {
    const batches = await db.medication_batches.where('medication_id').equals(medId).toArray();
    return batches.reduce((s, b) => s + b.quantity_available, 0);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t('pharmacy.title')}</h1>
        <div className="flex gap-2">
          <button onClick={() => { setSelectedMed(null); setShowForm('med'); }} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-nabd-green hover:bg-nabd-greenDark text-white text-sm">
            <Plus size={16} /> {t('pharmacy.new_medication')}
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-start p-3">{t('pharmacy.name')}</th>
              <th className="text-start p-3">{t('pharmacy.dci')}</th>
              <th className="text-start p-3">{t('pharmacy.form')}</th>
              <th className="text-start p-3">{t('pharmacy.dosage')}</th>
              <th className="text-start p-3">{t('pharmacy.min_stock')}</th>
              <th className="text-start p-3">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {meds.map(m => (
              <tr key={m.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="p-3 font-medium">{m.name}</td>
                <td className="p-3">{m.dci ?? '—'}</td>
                <td className="p-3">{m.form ?? '—'}</td>
                <td className="p-3">{m.dosage ?? '—'}</td>
                <td className="p-3">{m.min_stock}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <button onClick={() => { setSelectedMed(m); setShowForm('in'); }} className="text-nabd-green hover:underline" title={t('pharmacy.stock_in')}><PackagePlus size={16} /></button>
                    <button onClick={() => { setSelectedMed(m); setShowForm('out'); }} className="text-nabd-red hover:underline" title={t('pharmacy.stock_out')}><PackageMinus size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Formulaire médicament */}
      {showForm === 'med' && (
        <Modal onClose={() => setShowForm(null)} title={t('pharmacy.new_medication')}>
          <form onSubmit={submitMed} className="space-y-3">
            <input name="name" placeholder={t('pharmacy.name')} required className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-3">
              <input name="dci" placeholder={t('pharmacy.dci')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="form" placeholder={t('pharmacy.form')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="dosage" placeholder={t('pharmacy.dosage')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="unit" placeholder={t('pharmacy.unit')} defaultValue="box" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="min_stock" type="number" min={0} defaultValue={0} placeholder={t('pharmacy.min_stock')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <textarea name="description" rows={2} placeholder="Description" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <div className="flex justify-end gap-2"><BtnCancel onClick={() => setShowForm(null)} /><button type="submit" className="px-4 py-2 rounded-lg bg-nabd-green text-white">{t('common.save')}</button></div>
          </form>
        </Modal>
      )}

      {showForm === 'in' && selectedMed && (
        <Modal onClose={() => setShowForm(null)} title={`${t('pharmacy.stock_in')} – ${selectedMed.name}`}>
          <form onSubmit={submitIn} className="space-y-3">
            <input name="batch_number" placeholder={t('pharmacy.batch')} required className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-3">
              <input name="quantity" type="number" min={1} required placeholder={t('pharmacy.quantity')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="purchase_price" type="number" step="0.01" placeholder={t('pharmacy.purchase_price')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="received_at" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input name="expiry_date" type="date" required className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div className="flex justify-end gap-2"><BtnCancel onClick={() => setShowForm(null)} /><button type="submit" className="px-4 py-2 rounded-lg bg-nabd-green text-white">{t('common.save')}</button></div>
          </form>
        </Modal>
      )}

      {showForm === 'out' && selectedMed && (
        <Modal onClose={() => setShowForm(null)} title={`${t('pharmacy.stock_out')} – ${selectedMed.name}`}>
          <form onSubmit={submitOut} className="space-y-3">
            <input name="quantity" type="number" min={1} required placeholder={t('pharmacy.quantity')} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <select name="movement_type" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="out_rx">Ordonnance</option>
              <option value="out_exceptional">Sortie exceptionnelle</option>
              <option value="loss">Perte</option>
              <option value="adjustment">Ajustement</option>
            </select>
            <input name="reason" placeholder="Motif" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <p className="text-xs text-slate-500">FEFO : les lots à péremption la plus proche seront consommés en premier (côté serveur).</p>
            <div className="flex justify-end gap-2"><BtnCancel onClick={() => setShowForm(null)} /><button type="submit" className="px-4 py-2 rounded-lg bg-nabd-red text-white">{t('common.save')}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Modal({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800">
        <h2 className="text-lg font-bold mb-3">{title}</h2>
        {children}
      </div>
    </div>
  );
}
function BtnCancel({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700">Annuler</button>;
}