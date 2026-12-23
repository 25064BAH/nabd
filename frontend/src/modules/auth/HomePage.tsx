import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Wifi,
  WifiOff,
  Download,
  LogIn,
  Users,
  Stethoscope,
  Pill,
  FileText,
  Warehouse,
  BarChart3,
  Moon,
  Sun,
} from 'lucide-react';
import { Logo } from '../../components/Logo';
import { WaveBackground } from '../../components/WaveBackground';
import { useOnline } from '../../hooks/useOnline';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { useTheme } from '../../hooks/useTheme';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { getCurrentLanguage, type AppLanguage } from '../../utils/language';

const FEATURES: Array<{
  icon: typeof Users;
  fr: string;
  ar: string;
  en: string;
}> = [
  { icon: Users, fr: 'Gestion complète des patients', ar: 'إدارة شاملة للمرضى', en: 'Complete patient management' },
  { icon: Stethoscope, fr: 'Consultations et dossiers médicaux', ar: 'الاستشارات والسجلات الطبية', en: 'Consultations & medical records' },
  { icon: FileText, fr: 'Ordonnances numériques PDF', ar: 'وصفات طبية رقمية PDF', en: 'Digital PDF prescriptions' },
  { icon: Pill, fr: 'Pharmacie & lots FEFO', ar: 'الصيدلية والدفعات FEFO', en: 'Pharmacy & FEFO batches' },
  { icon: Warehouse, fr: 'Stocks offline-first', ar: 'مخزون يعمل دون إنترنت', en: 'Offline-first inventory' },
  { icon: BarChart3, fr: 'Rapports et statistiques', ar: 'تقارير وإحصائيات', en: 'Reports & statistics' },
];

function featureLabel(lang: AppLanguage, f: (typeof FEATURES)[number]): string {
  if (lang === 'ar') return f.ar;
  if (lang === 'en') return f.en;
  return f.fr;
}

export function HomePage(): ReactElement {
  const { t } = useTranslation();
  const nav = useNavigate();
  const online = useOnline();
  const { canInstall, install } = useInstallPrompt();
  const { dark, toggle } = useTheme();
  const lang = getCurrentLanguage();
  const isAr = lang === 'ar';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen relative overflow-hidden bg-white/70 dark:bg-slate-950/80"
    >
      <WaveBackground />

      <div className="relative z-10">
        <header className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 max-w-6xl mx-auto">
          <Logo size={40} withText />
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className={`flex items-center gap-1 text-sm ${online ? 'text-nabd-green' : 'text-nabd-red'}`}>
              {online ? <Wifi size={16} /> : <WifiOff size={16} />}
              <span className="sr-only sm:not-sr-only">{online ? t('app.online') : t('app.offline')}</span>
            </span>

            <LanguageSwitcher />

            <button
              onClick={toggle}
              className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title={dark ? 'Light' : 'Dark'}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12 sm:space-y-16">
          <section className="text-center space-y-4">
            <div className="flex justify-center">
              <Logo size={140} />
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-nabd-green">
              NABD <span className="font-arabic">نبض</span>
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-300">
              {t('app.slogan')} · <span className="text-nabd-red">{t('app.tagline')}</span>
            </p>
            <p className="max-w-2xl mx-auto text-slate-600 dark:text-slate-400">
              {t('app.description')}
            </p>

            <div className="flex flex-wrap justify-center gap-3 pt-4">
              <button
                onClick={() => nav('/login')}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-nabd-green hover:bg-nabd-greenDark text-white font-medium shadow-lg transition active:scale-[0.98]"
              >
                <LogIn size={18} /> {t('app.login')}
              </button>

              {canInstall && (
                <button
                  onClick={() => void install()}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl border-2 border-nabd-green text-nabd-green hover:bg-nabd-green/10 font-medium transition"
                >
                  <Download size={18} /> {t('app.install')}
                </button>
              )}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-center mb-8">{t('app.features')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map((f, i) => (
                <div
                  key={i}
                  className="bg-white/90 dark:bg-slate-900/90 backdrop-blur rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex items-start gap-3 shadow-sm"
                >
                  <div className="w-10 h-10 rounded-lg bg-nabd-green/10 text-nabd-green flex items-center justify-center shrink-0">
                    <f.icon size={20} />
                  </div>
                  <div className="font-medium min-w-0 break-words">{featureLabel(lang, f)}</div>
                </div>
              ))}
            </div>
          </section>
        </main>

        <footer className="text-center text-xs text-slate-500 px-4 pt-8 pb-10">
          © {new Date().getFullYear()} NABD · Healthcare & Pharmacy OS · Mauritanie
        </footer>
      </div>
    </div>
  );
}