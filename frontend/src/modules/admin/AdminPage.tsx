import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, FileSpreadsheet, Trash2, Link2 } from 'lucide-react';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';
import { currentUser } from '../../services/auth';

interface AdminUser {
  _id: string;
  full_name: string;
  email?: string | null;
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
  created: {
    email: string | null;
    phone: string | null;
    role: string;
    activation_link?: string;
    activation_sent?: boolean;
  }[];
  skipped: { email: string; reason: string }[];
  errors: { email: string; error: string }[];
}

interface CreateUserResponse {
  id: string;
  activation_link?: string;
  activation_sent?: boolean;
  temporary_password?: string;
}

export function AdminPage(): ReactElement {
  const { t } = useTranslation();
  const me = currentUser();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState<CreateUserResponse | null>(null);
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
    setFormSuccess(null);
    const fd = new FormData(e.currentTarget);

    const emailRaw = String(fd.get('email') ?? '').trim().toLowerCase();
    const phoneRaw = String(fd.get('phone') ?? '').trim();

    if (!emailRaw && !phoneRaw) {
      setFormError('Renseignez au moins un email ou un téléphone.');
      return;
    }

    try {
      const res = await api.post<CreateUserResponse>('/admin/users', {
        email: emailRaw || null,
        phone: phoneRaw || null,
        full_name: String(fd.get('full_name') ?? '').trim(),
        password: fd.get('password') ? String(fd.get('password')) : undefined,
        role: String(fd.get('role') ?? ''),
      });
      setFormSuccess(res.data);
      await load();
    } catch (err: any) {
      const code = err?.response?.data?.error;
      const details = err?.response?.data?.details;
      if (code === 'VALIDATION' && Array.isArray(details)) {
        const msgs = details.map((d: any) => `${d.path?.join('.')}: ${d.message}`).join(' | ');
        setFormError(`Validation : ${msgs}`);
      } else if (code === 'INVALID_EMAIL_SYNTAX') setFormError('Format email invalide.');
      else if (code === 'INVALID_PHONE_NUMBER') setFormError('Numéro de téléphone invalide.');
      else if (code === 'EMAIL_ALREADY_EXISTS') setFormError('Cet email existe déjà.');
      else if (code === 'PHONE_ALREADY_EXISTS') setFormError('Ce téléphone existe déjà.');
      else if (code === 'EMAIL_OR_PHONE_REQUIRED') setFormError('Email ou téléphone obligatoire.');
      else if (code === 'UNKNOWN_ROLE') setFormError('Rôle inconnu.');
      else setFormError(err?.response?.data?.message ?? code ?? t('common.error'));
    }
  };

  const removeUser = async (u: AdminUser): Promise<void> => {
    const label = u.email || u.phone || u.full_name;
    if (!window.confirm(`Supprimer définitivement l'utilisateur ${u.full_name} (${label}) ?`)) return;
    setFormError('');
    try {
      await api.delete(`/admin/users/${u._id}`);
      await load();
    } catch (err: any) {
      const code = err?.response?.data?.error;
      if (code === 'CANNOT_DELETE_SELF') setFormError('Vous ne pouvez pas supprimer votre propre compte.');
      else if (code === 'CANNOT_DELETE_LAST_ADMIN')
        setFormError('Impossible de supprimer le dernier administrateur.');
      else setFormError(err?.response?.data?.message ?? 'Suppression impossible');
    }
  };

  const resendActivation = async (u: AdminUser): Promise<void> => {
    setFormError('');
    try {
      const res = await api.post<{ activation_link: string; activation_sent: boolean }>(
        `/admin/users/${u._id}/resend-activation`
      );
      window.alert(
        res.data.activation_sent
          ? `Lien envoyé par email à ${u.email}.`
          : `Email non envoyé. Lien à transmettre :\n${res.data.activation_link}`
      );
    } catch (err: any) {
      setFormError(err?.response?.data?.error ?? 'Impossible de renvoyer le lien.');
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
      setImportError(err?.response?.data?.message ?? err?.response?.data?.error ?? 'Import échoué');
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
            setFormSuccess(null);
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
          Colonnes : <code>email</code> OU <code>phone</code> (au moins un), <code>full_name</code>,{' '}
          <code>role</code>. Optionnelles : <code>department_id</code>.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input type="file" name="file" accept=".xlsx,.xls,.ods,.csv" required className="text-sm" />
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
              <div className="bg-slate-50 dark:bg-slate-800 rounded p-2 text-xs space-y-2 max-h-64 overflow-y-auto">
                {importResult.created.map((c, i) => (
                  <div key={i} className="border-b border-slate-200 dark:border-slate-700 pb-2">
                    <div className="font-medium break-all">
                      {c.email ? `📧 ${c.email}` : `📱 ${c.phone}`} · rôle : {c.role}
                    </div>
                    {c.activation_link && (
                      <div className="text-slate-500 break-all">
                        {c.activation_sent
                          ? '✅ Lien envoyé par email'
                          : '⚠️ Email non envoyé — lien à transmettre :'}{' '}
                        <span className="font-mono text-[11px]">{c.activation_link}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {importResult.skipped.length > 0 && (
              <div className="text-amber-600 break-all">
                {importResult.skipped.length} ignoré(s) :{' '}
                {importResult.skipped.map((s) => `${s.email} (${s.reason})`).join(', ')}
              </div>
            )}

            {importResult.errors.length > 0 && (
              <div className="text-nabd-red break-all">
                {importResult.errors.length} erreur(s) :{' '}
                {importResult.errors.map((er) => `${er.email} (${er.error})`).join(', ')}
              </div>
            )}
          </div>
        )}
      </form>

      {/* Tableau des utilisateurs */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="table-cards w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-start p-3">{t('admin.full_name')}</th>
              <th className="text-start p-3 sm:min-w-[260px]">Email / Téléphone</th>
              <th className="text-start p-3">{t('admin.role')}</th>
              <th className="text-start p-3">Statut</th>
              <th className="text-start p-3">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr>
                <td colSpan={5} data-label="" className="p-6 text-center text-slate-500">
                  {loading ? t('common.loading') : t('common.no_data')}
                </td>
              </tr>
            )}
            {users.map((u) => (
              <tr key={u._id} className="border-t border-slate-100 dark:border-slate-800">
                <td data-label={t('admin.full_name')} className="p-3 font-medium">{u.full_name}</td>
                <td data-label="Contact" className="p-3 align-top"><div className="min-w-0">
                  {u.email && (
                    <div className="text-sm break-all max-w-[320px] whitespace-normal">📧 {u.email}</div>
                  )}
                  {u.phone && (
                    <div className="text-xs text-slate-500 break-all max-w-[320px] whitespace-normal">
                      📱 {u.phone}
                    </div>
                  )}
                  {!u.email && !u.phone && <div className="text-slate-400">—</div>}
                </div></td>
                <td data-label={t('admin.role')} className="p-3">
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    {u.role}
                  </span>
                </td>
                <td data-label="Statut" className="p-3">
                  {u.is_active ? (
                    <span className="text-nabd-green text-xs">{t('admin.active')}</span>
                  ) : (
                    <span className="text-nabd-red text-xs">{t('admin.inactive')}</span>
                  )}
                </td>
                <td data-label={t('common.actions')} className="p-3">
                  <div className="flex items-center gap-3 whitespace-nowrap">
                    <button
                      onClick={() => void resendActivation(u)}
                      title="Renvoyer le lien d'activation"
                      className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
                    >
                      <Link2 size={14} /> Lien
                    </button>
                    <button
                      onClick={() => void removeUser(u)}
                      disabled={u._id === me?.id}
                      title={u._id === me?.id ? 'Impossible de supprimer votre propre compte' : 'Supprimer'}
                      className="flex items-center gap-1 text-xs text-nabd-red hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 size={14} /> Supprimer
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Journal d'audit */}
      <div>
        <h2 className="text-lg font-bold mb-2">{t('admin.audit')}</h2>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 max-h-96 overflow-auto">
          <table className="table-cards w-full text-xs">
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
                  <td data-label={t('prescriptions.date')} className="p-2">{formatDateTime(l.created_at)}</td>
                  <td data-label="Utilisateur" className="p-2">{l.full_name ?? '—'}</td>
                  <td data-label="Action" className="p-2 font-mono">{l.action}</td>
                  <td data-label="Entité" className="p-2">{l.entity}</td>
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
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-md space-y-3 border border-slate-200 dark:border-slate-800"
          >
            <h2 className="text-lg font-bold">{t('admin.new_user')}</h2>

            {formSuccess ? (
              <div className="space-y-3">
                <div className="text-sm text-nabd-green">✅ Utilisateur créé.</div>
                {formSuccess.activation_link && (
                  <div className="text-xs bg-slate-50 dark:bg-slate-800 p-2 rounded break-all">
                    {formSuccess.activation_sent
                      ? 'Lien envoyé par email.'
                      : 'Lien à transmettre à l’utilisateur :'}
                    <div className="font-mono break-all mt-1 text-[11px]">
                      {formSuccess.activation_link}
                    </div>
                  </div>
                )}
                {formSuccess.temporary_password && (
                  <div className="text-xs bg-slate-50 dark:bg-slate-800 p-2 rounded break-all">
                    Mot de passe temporaire :{' '}
                    <span className="font-mono font-bold">{formSuccess.temporary_password}</span>
                  </div>
                )}
                <button
                  onClick={() => {
                    setShowForm(false);
                    setFormSuccess(null);
                  }}
                  className="w-full px-4 py-2 rounded-lg bg-nabd-green text-white"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void createUser(e)} className="space-y-3">
                <input
                  name="full_name"
                  placeholder={t('admin.full_name')}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  name="email"
                  type="email"
                  placeholder="Email (optionnel si téléphone fourni)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  name="phone"
                  placeholder="Téléphone (ex. 44123456 ou +22244123456)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <p className="text-xs text-slate-500">
                  Au moins un des deux (email ou téléphone) est obligatoire.
                </p>
                <input
                  name="password"
                  type="password"
                  placeholder="Mot de passe (optionnel)"
                  minLength={8}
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}