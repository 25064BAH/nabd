import { useState, type FormEvent, type ReactElement } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Moon, Sun, LogIn } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { login } from '../../services/auth';
import { syncEngine } from '../../sync/SyncEngine';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { useTheme } from '../../hooks/useTheme';

export function LoginPage(): ReactElement {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { dark, toggle } = useTheme();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(identifier.trim(), password);
      void syncEngine.flush();
      nav('/dashboard');
    } catch (err: any) {
      const code = err?.response?.data?.error;
      if (code === 'INVALID_CREDENTIALS') setError(t('auth.error'));
      else if (code === 'INVALID_EMAIL_SYNTAX') setError(t('auth.invalid_email'));
      else if (code === 'EMAIL_DOMAIN_NOT_FOUND') setError(t('auth.email_not_found'));
      else if (code === 'INVALID_PHONE_NUMBER') setError('Numéro de téléphone invalide');
      else if (code === 'INVALID_IDENTIFIER') setError('Email ou téléphone invalide');
      else if (code === 'VALIDATION') setError('Champs invalides.');
      else setError(err?.message ?? t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative grid lg:grid-cols-2 bg-slate-50/70 dark:bg-slate-950/80 overflow-hidden">
      <div className="flex items-center justify-center p-6 lg:p-12 relative z-10">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-between mb-6">
            <LanguageSwitcher />
            <button onClick={toggle} className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>

          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-8">
            <div className="flex justify-center mb-6">
              <Logo size={84} withText />
            </div>
            <h1 className="text-2xl font-bold text-center mb-6">{t('auth.login')}</h1>

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="block text-sm mb-1">Email ou téléphone</label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  autoFocus
                  placeholder="nom@domaine.mr ou +222XXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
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
                    className="w-full px-3 py-2 pe-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-slate-500"
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="text-sm text-nabd-red bg-nabd-red/10 p-2 rounded">{error}</div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-nabd-green hover:bg-nabd-greenDark text-white font-medium disabled:opacity-60"
              >
                <LogIn size={18} />
                {loading ? t('common.loading') : t('auth.login')}
              </button>
            </form>

            <div className="mt-4 text-center text-sm">
              <Link to="/forgot-password" className="text-nabd-green hover:underline">
                Mot de passe oublié ?
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="relative hidden lg:block overflow-hidden">
        <img
          src="/logo/login-bg.jpg"
          alt="NABD"
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            const img = e.currentTarget as HTMLImageElement;
            img.src = '/logo/logo.png';
            img.className = 'absolute inset-0 w-full h-full object-contain p-20';
          }}
        />
      </div>
    </div>
  );
}