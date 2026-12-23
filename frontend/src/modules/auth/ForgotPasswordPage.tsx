import { useState, type FormEvent, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { Logo } from '../../components/Logo';

export function ForgotPasswordPage(): ReactElement {
  const [identifier, setIdentifier] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { identifier: identifier.trim() });
      setSent(true);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Erreur');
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
        <h1 className="text-xl font-bold text-center mb-4">Mot de passe oublié</h1>

        {sent ? (
          <p className="text-center text-sm text-nabd-green">
            Si l'identifiant existe et possède un email, un lien a été envoyé.
            Sinon contactez l'administrateur.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Email ou téléphone"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            {error && <div className="text-sm text-nabd-red">{error}</div>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-nabd-green text-white disabled:opacity-60"
            >
              {loading ? 'Envoi...' : 'Envoyer'}
            </button>
          </form>
        )}

        <div className="mt-4 text-center text-sm">
          <Link to="/login" className="text-nabd-green hover:underline">Retour</Link>
        </div>
      </div>
    </div>
  );
}