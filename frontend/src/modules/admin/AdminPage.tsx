import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, FileSpreadsheet, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';
import { currentUser } from '../../services/auth';

interface AdminUser {
  _id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: string;
  department?: string | null;
  is_active: boolean;
}

interface AuditLog {
  _id: string;
  action: string;
  entity: string | null;
  entity_id: string | null;
  created_at: string;
  full_name?: string | null;
}

interface ImportResult {
  created: { email: string; password: string; role: string }[];
  skipped: { email: string; reason: string }[];
  errors: { email: string; error: string }[];
}

export function AdminPage(): ReactElement {
  const { t } = useTranslation();
  const me = currentUser();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState('');

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      const [u, l] = await Promise.all([
        api.get<{ data: AdminUser[] }>('/admin/users'),
        api.get<{ data: AuditLog[] }>('/admin/audit'),
      ]);
      setUsers(u.data.data ?? []);
      setLogs(l.data.data ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createUser = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setFormError('');
    const fd = new FormData(e.currentTarget);
    try {
      await api.post('/admin/users', {
        email: String(fd.get('email') ?? '').trim().toLowerCase(),
        full_name: String(fd.get('full_name') ?? '').trim(),
        password: String(fd.get('password') ?? ''),
        role: String(fd.get('role') ?? ''),
        phone: fd.get('phone') ? String(fd.get('phone')) : null,
      });
      setShowForm(false);
      await load();
    } catch (err: any) {
      const code = err?.response?.data?.error;
      if (code === 'EMAIL_DOMAIN_NOT_FOUND') setFormError(t('auth.email_not_found'));
      else if (code === 'INVALID_EMAIL_SYNTAX') setFormError(t('auth.invalid_email'));
      else if (code === 'EMAIL_ALREADY_EXISTS') setFormError('Cet email existe déjà');
      else if (code === 'PASSWORD_TOO_SHORT') setFormError('Mot de passe trop court (min 8 caractères)');
      else setFormError(err?.message ?? t('common.error'));
    }
  };

  const removeUser = async (u: AdminUser): Promise<void> => {
    if (!window.confirm(`Supprimer définitivement l'utilisateur ${u.full_name} (${u.email}) ?`)) {
      return;
    }
    setFormError('');
    try {
      await api.delete(`/admin/users/${u._id}`);
      await load();
    } catch (err: any) {
      const code = err?.response?.data?.error;
      if (code === 'CANNOT_DELETE_SELF') setFormError('Vous ne pouvez pas supprimer votre propre compte.');
      else if (code === 'CANNOT_DELETE_LAST_ADMIN') setFormError('Impossible de supprimer le dernier administrateur.');
      else setFormError(err?.response?.data?.message ?? 'Suppression impossible');
    }
  };

  const importUsers = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const form = e.currentTarget;
    const fileInput = form.querySelector<HTMLInputElement>('input[type="file"]');
    const file = fileInput?.files?.[0];
    if (!file) return;

    setImportError('');
    setImportResult(null);
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post<ImportResult>('/admin/users/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data);
      form.reset();
      await load();
    } catch (err: any) {
      setImportError(
        err?.response?.data?.message ?? err?.response?.data?.error ?? 'Import échoué'
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t('admin.title')}</h1>
        <button
          onClick={() => {
            setFormError('');
            setShowForm(true);
          }}
          className="px-4 py-2 rounded-lg bg-nabd-green text-white text-sm"
        >
          {t('admin.new_user')}
        </button>
      </div>

      {formError && (
        <div className="text-sm text-nabd-red bg-nabd-red/10 border border-nabd-red/20 p-3 rounded-lg">
          {formError}
        </div>
      )}

      {/* Import Excel / ODS / CSV */}
      <form
        onSubmit={(e) => void importUsers(e)}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
      >
        <div className="flex items-center gap-2 font-semibold">
          <FileSpreadsheet size={18} className="text-nabd-green" />
          Importer des utilisateurs (Excel .xlsx / .xls, ODS, CSV)
        </div>
        <p className="text-xs text-slate-500">
          Colonnes obligatoires : <code>email</code>, <code>full_name</code>, <code>role</code>.
          Optionnelles : <code>phone</code>, <code>department_id</code>, <code>password</code>.
          Rôles autorisés : <code>admin</code>, <code>secretary</code>, <code>nurse</code>,
          <code>doctor</code>, <code>pharmacist</code>, <code>storekeeper</code>.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            name="file"
            accept=".xlsx,.xls,.ods,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.oasis.opendocument.spreadsheet,text/csv"
            required
            className="text-sm"
          />
          <button
            type="submit"
            disabled={importing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-nabd-green hover:bg-nabd-greenDark text-white text-sm disabled:opacity-50"
          >
            <Upload size={16} /> {importing ? 'Import...' : 'Importer'}
          </button>
        </div>

        {importError && (
          <div className="text-sm text-nabd-red bg-nabd-red/10 p-2 rounded">{importError}</div>
        )}

        {importResult && (
          <div className="space-y-2 text-sm">
            <div className="text-nabd-green font-medium">
              {importResult.created.length} utilisateur(s) créé(s)
            </div>
            {importResult.created.length > 0 && (
              <div className="bg-slate-50 dark:bg-slate-800 rounded p-2 font-mono text-xs space-y-1 max-h-48 overflow-y-auto">
                {importResult.created.map((c) => (
                  <div key={c.email}>
                    ✅ {c.email} · rôle: {c.role} · mot de passe: <b>{c.password}</b>
                  </div>
                ))}
              </div>
            )}
            {importResult.skipped.length > 0 && (
              <div className="text-amber-600">
                {importResult.skipped.length} ignoré(s) :{' '}
                {importResult.skipped.map((s) => `${s.email} (${s.reason})`).join(', ')}
              </div>
            )}
            {importResult.errors.length > 0 && (
              <div className="text-nabd-red">
                {importResult.errors.length} erreur(s) :{' '}
                {importResult.errors.map((er) => `${er.email} (${er.error})`).join(', ')}
              </div>
            )}
            <p className="text-xs text-slate-500">
              ⚠️ Notez les mots de passe générés : ils ne sont affichés qu'une seule fois.
            </p>
          </div>
        )}
      </form>

      {/* Liste des utilisateurs */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-start p-3">{t('admin.full_name')}</th>
              <th className="text-start p-3">Email</th>
              <th className="text-start p-3">{t('admin.role')}</th>
              <th className="text-start p-3">Statut</th>
              <th className="text-start p-3">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-500">
                  {loading ? t('common.loading') : t('common.no_data')}
                </td>
              </tr>
            )}
            {users.map((u) => (
              <tr key={u._id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="p-3 font-medium">{u.full_name}</td>
                <td className="p-3">{u.email}</td>
                <td className="p-3">
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    {u.role}
                  </span>
                </td>
                <td className="p-3">
                  {u.is_active ? (
                    <span className="text-nabd-green text-xs">{t('admin.active')}</span>
                  ) : (
                    <span className="text-nabd-red text-xs">{t('admin.inactive')}</span>
                  )}
                </td>
                <td className="p-3">
                  <button
                    onClick={() => void removeUser(u)}
                    disabled={u._id === me?.id}
                    title={u._id === me?.id ? 'Impossible de supprimer votre propre compte' : 'Supprimer'}
                    className="flex items-center gap-1 text-xs text-nabd-red hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 size={14} /> Supprimer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Journal d'audit */}
      <div>
        <h2 className="text-lg font-bold mb-2">{t('admin.audit')}</h2>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-96 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="text-start p-2">{t('prescriptions.date')}</th>
                <th className="text-start p-2">Utilisateur</th>
                <th className="text-start p-2">Action</th>
                <th className="text-start p-2">Entité</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="p-2">{formatDateTime(l.created_at)}</td>
                  <td className="p-2">{l.full_name ?? '—'}</td>
                  <td className="p-2 font-mono">{l.action}</td>
                  <td className="p-2">{l.entity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modale création manuelle */}
      {showForm && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowForm(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void createUser(e)}
            className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-md space-y-3 border border-slate-200 dark:border-slate-800"
          >
            <h2 className="text-lg font-bold">{t('admin.new_user')}</h2>

            <input
              name="full_name"
              placeholder={t('admin.full_name')}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              name="email"
              type="email"
              placeholder="Email"
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              name="password"
              type="password"
              placeholder="Mot de passe (min 8)"
              required
              minLength={8}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              name="phone"
              placeholder="Téléphone"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <select
              name="role"
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="admin">Admin</option>
              <option value="secretary">Secrétaire</option>
              <option value="nurse">Infirmier</option>
              <option value="doctor">Médecin</option>
              <option value="pharmacist">Pharmacien</option>
              <option value="storekeeper">Magasinier</option>
            </select>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700"
              >
                {t('common.cancel')}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-nabd-green text-white">
                {t('common.create')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}