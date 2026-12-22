import { useState, type FormEvent, type ReactElement } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { Logo } from '../../components/Logo';

export function ResetPasswordPage(): ReactElement {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    if (!token) {
      setError('Lien invalide (token manquant).');
      return;
    }
    if (password.length < 8) {
      setError('Mot de passe trop court (min 8 caractères).');
      return;
    }
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      nav('/login');
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Lien invalide ou expiré.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl p-8 border border-slate-200 dark:border-slate-800">
        <div className="flex justify-center mb-6">
          <Logo size={84} withText />
        </div>
        <h1 className="text-xl font-bold text-center mb-4">Nouveau mot de passe</h1>

        <form onSubmit={onSubmit} className="space-y-4">
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nouveau mot de passe"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirmer le mot de passe"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          {error && (
            <div className="text-sm text-nabd-red bg-nabd-red/10 p-2 rounded">{error}</div>
          )}
          <button
            type="submit"
            disabled={loading || !token}
            className="w-full py-2.5 rounded-lg bg-nabd-green text-white disabled:opacity-60"
          >
            {loading ? '...' : 'Définir le mot de passe'}
          </button>
        </form>

        <div className="mt-4 text-center text-sm">
          <Link to="/login" className="text-nabd-green hover:underline">Retour à la connexion</Link>
        </div>
      </div>
    </div>
  );
}