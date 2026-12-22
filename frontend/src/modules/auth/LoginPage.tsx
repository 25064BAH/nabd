import { useState, type FormEvent, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Moon, Sun, LogIn, ShieldCheck, WifiOff } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { login } from '../../services/auth';
import { syncEngine } from '../../sync/SyncEngine';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { useTheme } from '../../hooks/useTheme';
import { WaveBackground } from '../../components/WaveBackground';

export function LoginPage(): ReactElement {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { dark, toggle } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      void syncEngine.flush();
      nav('/dashboard');
    } catch (err: any) {
      const code = err?.response?.data?.error;
      if (code === 'INVALID_CREDENTIALS') setError(t('auth.error'));
      else if (code === 'INVALID_EMAIL_SYNTAX') setError(t('auth.invalid_email'));
      else if (code === 'EMAIL_DOMAIN_NOT_FOUND') setError(t('auth.email_not_found'));
      else setError(err?.message ?? t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative grid lg:grid-cols-2 bg-slate-50 dark:bg-slate-950 overflow-hidden">
      <WaveBackground />

      {/* GAUCHE : IMAGE PLEIN ÉCRAN SANS TEXTE PAR-DESSUS */}
      <div className="relative hidden lg:block overflow-hidden">
        <img
          src="/logo/login-bg.jpg"
          alt="NABD Healthcare"
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            const img = e.currentTarget as HTMLImageElement;
            img.src = '/logo/logo.png';
            img.className =
              'absolute inset-0 w-full h-full object-contain p-20 bg-gradient-to-br from-nabd-green/10 via-white to-nabd-red/10 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900';
          }}
        />
        {/* Voile très léger uniquement pour la lisibilité du petit badge bas */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />

        <div className="relative z-10 h-full flex flex-col justify-between p-8">
          <div className="inline-flex items-center gap-2 bg-white/80 dark:bg-slate-900/80 backdrop-blur px-3 py-2 rounded-xl w-fit shadow">
            <Logo size={32} />
            <span className="font-bold text-nabd-green">NABD</span>
          </div>

          <div className="inline-flex items-center gap-2 text-xs text-white/90 bg-black/30 backdrop-blur px-3 py-1.5 rounded-full w-fit">
            <ShieldCheck size={14} /> Sécurisé · JWT · RBAC · Audit
          </div>
        </div>
      </div>

      {/* DROITE : FORMULAIRE */}
      <div className="flex items-center justify-center p-6 lg:p-12 relative z-10">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-between mb-6">
            <LanguageSwitcher />
            <button
              onClick={toggle}
              className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
              title={dark ? 'Light' : 'Dark'}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>

          <div className="lg:hidden flex justify-center mb-6">
            <Logo size={84} withText />
          </div>

          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-8 animate-[fadeInUp_0.5s_ease-out]">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold">{t('auth.login')}</h1>
              <p className="text-sm text-slate-500 mt-1">{t('app.slogan')}</p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="block text-sm mb-1">{t('auth.email')}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  autoComplete="email"
                  placeholder="nom@domaine.mr"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-nabd-green focus:border-nabd-green outline-none transition"
                />
              </div>

              <div>
                <label className="block text-sm mb-1">{t('auth.password')}</label>
                <div className="relative">
                  <input
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-nabd-green focus:border-nabd-green outline-none transition pe-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute end-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-nabd-green transition"
                    aria-label={show ? t('auth.hide') : t('auth.show')}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="text-sm text-nabd-red bg-nabd-red/10 border border-nabd-red/20 p-2.5 rounded-lg animate-[shake_0.3s_ease-in-out]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-nabd-green hover:bg-nabd-greenDark active:scale-[0.98] text-white font-medium shadow-lg shadow-nabd-green/30 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <LogIn size={18} />
                )}
                {loading ? t('common.loading') : t('auth.login')}
              </button>
            </form>

            <p className="mt-6 text-[11px] text-center text-slate-400">
              {t('app.tagline')} · Mauritanie
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}