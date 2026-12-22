import type { ReactElement, ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Languages } from 'lucide-react';
import { applyLanguage, getCurrentLanguage } from '../utils/language';

export function LanguageSwitcher(): ReactElement {
  const { i18n } = useTranslation();
  const current = getCurrentLanguage();

  const onChange = (e: ChangeEvent<HTMLSelectElement>): void => {
    applyLanguage(e.target.value as 'fr' | 'ar' | 'en');
  };

  return (
    <div className="flex items-center gap-1">
      <Languages size={16} className="text-slate-500" />
      <select
        value={current}
        onChange={onChange}
        aria-label={i18n.language}
        className="text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-nabd-green"
      >
        <option value="fr">FR</option>
        <option value="ar">AR</option>
        <option value="en">EN</option>
      </select>
    </div>
  );
}