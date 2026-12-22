import { useState, type ReactElement } from 'react';
import { Phone, X } from 'lucide-react';

interface PhoneFabProps {
  phone?: string | null;
  label?: string;
}

/**
 * Floating Action Button toujours visible.
 * Si aucun numéro n'est enregistré, affiche un bouton d'aide.
 * Si un numéro existe, clic → panneau + lien tel:.
 */
export function PhoneFab({ phone, label }: PhoneFabProps): ReactElement {
  const [open, setOpen] = useState(false);

  const hasPhone = Boolean(phone && phone.trim().length > 0);
  const clean = hasPhone ? String(phone).replace(/\s+/g, '') : '';

  return (
    <div className="fixed bottom-6 end-6 z-[60] flex flex-col items-end gap-2 print:hidden">
      {open && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl px-4 py-3 max-w-xs">
          <div className="text-xs text-slate-500 mb-1">{label ?? 'Téléphone'}</div>
          {hasPhone ? (
            <a
              href={`tel:${clean}`}
              className="font-mono text-sm break-all text-nabd-green hover:underline"
            >
              {phone}
            </a>
          ) : (
            <div className="text-xs text-slate-500">
              Aucun numéro enregistré. Contactez l’administrateur.
            </div>
          )}
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        title={hasPhone ? String(phone) : 'Aucun numéro enregistré'}
        aria-label={hasPhone ? `Téléphone : ${phone}` : 'Aucun numéro enregistré'}
        className="flex items-center gap-2 h-14 px-4 rounded-full bg-nabd-green hover:bg-nabd-greenDark text-white shadow-xl transition active:scale-95"
      >
        {open ? <X size={20} /> : <Phone size={20} />}
        <span className="text-sm font-medium max-w-[200px] break-all">
          {hasPhone ? phone : 'Téléphone'}
        </span>
      </button>
    </div>
  );
}