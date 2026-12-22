import { useState, type ReactElement } from 'react';
import { Phone, X } from 'lucide-react';

interface PhoneFabProps {
  phone?: string | null;
  label?: string;
}

/**
 * Floating Action Button affichant le numéro de téléphone en entier.
 * Cliquer dessus ouvre un panneau avec le numéro + lien tel:.
 */
export function PhoneFab({ phone, label }: PhoneFabProps): ReactElement | null {
  const [open, setOpen] = useState(false);
  if (!phone) return null;

  const clean = phone.replace(/\s+/g, '');

  return (
    <div className="fixed bottom-6 end-6 z-[60] flex flex-col items-end gap-2 print:hidden">
      {open && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl px-4 py-3 max-w-xs">
          <div className="text-xs text-slate-500 mb-1">{label ?? 'Téléphone'}</div>
          <a
            href={`tel:${clean}`}
            className="font-mono text-sm break-all text-nabd-green hover:underline"
          >
            {phone}
          </a>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        title={phone}
        aria-label={`Téléphone : ${phone}`}
        className="flex items-center gap-2 h-14 px-4 rounded-full bg-nabd-green hover:bg-nabd-greenDark text-white shadow-xl transition active:scale-95"
      >
        {open ? <X size={20} /> : <Phone size={20} />}
        <span className="text-sm font-medium max-w-[180px] break-all">{phone}</span>
      </button>
    </div>
  );
}