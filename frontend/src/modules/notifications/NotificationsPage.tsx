import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Inbox, Send, Reply, RefreshCw, Mail, CheckCircle2, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';
import { currentUser } from '../../services/auth';

interface NotificationItem {
  _id: string;
  title: string;
  body?: string | null;
  type: string;
  is_read: boolean;
  created_at: string;
}

interface MessageItem {
  _id: string;
  thread_id: string;
  direction: 'inbound' | 'outbound' | 'internal';
  from: string;
  to: string;
  subject: string;
  body: string;
  read: boolean;
  email_sent?: boolean;
  error?: string | null;
  created_at: string;
}

interface ThreadSummary {
  _id: string;
  subject: string;
  last_at: string;
  count: number;
  unread?: number;
  last_message: MessageItem;
}

interface UserItem {
  _id: string;
  email: string;
  phone?: string | null;
  full_name: string;
}

type Tab = 'notifications' | 'inbox' | 'compose';

export function NotificationsPage(): ReactElement {
  const { t } = useTranslation();
  const user = currentUser();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<Tab>('notifications');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [activeThread, setActiveThread] = useState<MessageItem[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [users, setUsers] = useState<UserItem[]>([]);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loadingPull, setLoadingPull] = useState(false);
  const [sending, setSending] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const r = await api.get<{ data: NotificationItem[] }>('/notifications');
      setNotifications(r.data.data ?? []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadThreads = useCallback(async () => {
    try {
      const r = await api.get<{ data: ThreadSummary[] }>('/messages/threads');
      setThreads(r.data.data ?? []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const r = await api.get<{ data: UserItem[] }>('/messages/users');
      setUsers(r.data.data ?? []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
    void loadThreads();
    void loadUsers();
  }, [loadNotifications, loadThreads, loadUsers]);

  const flashSuccess = (msg: string): void => {
    setSuccess(msg);
    setError('');
    setTimeout(() => setSuccess(''), 4000);
  };

  const handleApiError = (err: any): void => {
    const code = err?.response?.data?.error;
    const detail = err?.response?.data?.message;
    if (code === 'EMAIL_DOMAIN_NOT_FOUND') setError(t('auth.email_not_found'));
    else if (code === 'INVALID_EMAIL_SYNTAX') setError(t('auth.invalid_email'));
    else if (code === 'EMAIL_ALREADY_EXISTS') setError('Cet email existe déjà');
    else setError(detail ?? code ?? err?.message ?? t('common.error'));
  };

  const openThread = async (threadId: string): Promise<void> => {
    setActiveThreadId(threadId);
    setError('');
    try {
      const r = await api.get<{ data: MessageItem[] }>(`/messages/threads/${threadId}`);
      setActiveThread(r.data.data ?? []);
      await api.post(`/messages/threads/${threadId}/read`);
      await loadThreads();
    } catch (err) {
      handleApiError(err);
    }
  };

  const deleteThread = async (threadId: string): Promise<void> => {
    if (!window.confirm('Supprimer cette conversation ?')) return;
    setError('');
    try {
      await api.delete(`/messages/threads/${threadId}`);
      if (activeThreadId === threadId) {
        setActiveThreadId(null);
        setActiveThread([]);
      }
      await loadThreads();
      flashSuccess('Conversation supprimée.');
    } catch (err: any) {
      handleApiError(err);
    }
  };

  const reply = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!activeThreadId) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body = String(fd.get('body') ?? '').trim();
    const sendEmail = fd.get('send_email') === 'on';
    if (!body) return;

    setError('');
    setSending(true);
    try {
      const res = await api.post<{ email_sent?: boolean; reason?: string }>(
        `/messages/threads/${activeThreadId}/reply`,
        { body, send_email: sendEmail }
      );
      form.reset();
      await openThread(activeThreadId);
      await loadThreads();
      if (sendEmail) {
        if (res.data.email_sent) flashSuccess('Réponse envoyée par email.');
        else flashSuccess('Réponse enregistrée (email non envoyé).');
      } else {
        flashSuccess('Réponse envoyée.');
      }
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setSending(false);
    }
  };

  const sendInternal = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const to_user_id = String(fd.get('to_user_id') ?? '');
    const subject = String(fd.get('subject') ?? '').trim();
    const body = String(fd.get('body') ?? '').trim();
    const sendEmail = fd.get('send_email') === 'on';
    if (!to_user_id || !subject || !body) return;

    setError('');
    setSending(true);
    try {
      const res = await api.post<{ email_sent?: boolean; reason?: string }>('/messages/send', {
        to_user_id,
        subject,
        body,
        send_email: sendEmail,
      });
      form.reset();
      await loadThreads();
      setTab('inbox');
      if (sendEmail) {
        if (res.data.email_sent) flashSuccess('Message envoyé (interne + email).');
        else flashSuccess('Message interne envoyé (email non envoyé).');
      } else {
        flashSuccess('Message interne envoyé.');
      }
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setSending(false);
    }
  };

  const sendExternal = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const to = String(fd.get('to') ?? '').trim().toLowerCase();
    const subject = String(fd.get('subject') ?? '').trim();
    const body = String(fd.get('body') ?? '').trim();
    if (!to || !subject || !body) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(to)) {
      setError(t('auth.invalid_email'));
      return;
    }

    setError('');
    setSending(true);
    try {
      const res = await api.post<{ email_sent?: boolean; reason?: string }>('/messages/email/send', {
        to,
        subject,
        body,
      });
      form.reset();
      await loadThreads();
      setTab('inbox');
      if (res.data.email_sent) {
        flashSuccess('Email envoyé.');
      } else {
        flashSuccess(
          `Message enregistré dans la Boîte (envoi email non effectué : ${res.data.reason ?? 'config manquante'}).`
        );
      }
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setSending(false);
    }
  };

  const pullImap = async (): Promise<void> => {
    setError('');
    setLoadingPull(true);
    try {
      const res = await api.post<{ imported: number }>('/messages/pull-imap');
      await loadThreads();
      await loadNotifications();
      flashSuccess(`${res.data.imported ?? 0} email(s) importé(s).`);
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setLoadingPull(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t('nav.messages') || 'Messages'}</h1>
        <button
          onClick={() => void pullImap()}
          disabled={loadingPull}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
        >
          <RefreshCw size={14} className={loadingPull ? 'animate-spin' : ''} />
          Relever emails
        </button>
      </div>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setTab('notifications')}
          className={`flex items-center gap-2 px-4 py-2 text-sm border-b-2 transition ${
            tab === 'notifications' ? 'border-nabd-green text-nabd-green' : 'border-transparent text-slate-500'
          }`}
        >
          <Bell size={16} /> Notifications
        </button>
        <button
          onClick={() => setTab('inbox')}
          className={`flex items-center gap-2 px-4 py-2 text-sm border-b-2 transition ${
            tab === 'inbox' ? 'border-nabd-green text-nabd-green' : 'border-transparent text-slate-500'
          }`}
        >
          <Inbox size={16} /> Boîte ({threads.length})
        </button>
        <button
          onClick={() => setTab('compose')}
          className={`flex items-center gap-2 px-4 py-2 text-sm border-b-2 transition ${
            tab === 'compose' ? 'border-nabd-green text-nabd-green' : 'border-transparent text-slate-500'
          }`}
        >
          <Send size={16} /> Nouveau message
        </button>
      </div>

      {error && (
        <div className="text-sm text-nabd-red bg-nabd-red/10 border border-nabd-red/20 p-3 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 text-sm text-nabd-green bg-nabd-green/10 border border-nabd-green/20 p-3 rounded-lg">
          <CheckCircle2 size={16} /> {success}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
          {notifications.length === 0 && (
            <div className="p-8 text-center text-slate-500">{t('common.no_data')}</div>
          )}
          {notifications.map((n) => (
            <div key={n._id} className="p-4 flex items-start gap-3">
              <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.is_read ? 'bg-slate-300' : 'bg-nabd-green'}`} />
              <div className="flex-1">
                <div className="flex justify-between items-start gap-2">
                  <div className="font-medium">{n.title}</div>
                  <div className="text-xs text-slate-500 shrink-0">{formatDateTime(n.created_at)}</div>
                </div>
                {n.body && <div className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{n.body}</div>}
                <div className="text-xs mt-1 text-nabd-green font-medium">{n.type}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'inbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden lg:col-span-1 flex flex-col">
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm">
              Conversations
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
              {threads.length === 0 && (
                <div className="p-6 text-center text-slate-500 text-sm">{t('common.no_data')}</div>
              )}
              {threads.map((th) => (
                <div
                  key={th._id}
                  className={`flex items-start justify-between gap-2 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition ${
                    activeThreadId === th._id ? 'bg-nabd-green/10 border-s-2 border-nabd-green' : ''
                  }`}
                >
                  <button
                    onClick={() => void openThread(th._id)}
                    className="flex-1 text-start min-w-0"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="font-medium text-sm truncate">{th.subject}</div>
                      <div className="text-[10px] text-slate-500 shrink-0">{formatDateTime(th.last_at)}</div>
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {th.last_message.direction === 'inbound'
                        ? `📩 ${th.last_message.from}`
                        : th.last_message.direction === 'outbound'
                        ? `📧 ${th.last_message.to}`
                        : `💬 ${th.last_message.from} → ${th.last_message.to}`}
                    </div>
                  </button>
                  {(th.unread ?? 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-nabd-red text-white text-[10px] font-bold shrink-0">
                      {th.unread}
                    </span>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteThread(th._id);
                    }}
                    title="Supprimer la conversation"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-nabd-red hover:bg-nabd-red/10 transition shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 lg:col-span-2 flex flex-col">
            {!activeThreadId && (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-sm p-12">
                Sélectionnez une conversation à gauche
              </div>
            )}
            {activeThreadId && (
              <>
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm flex items-center justify-between">
                  <span>{activeThread[0]?.subject ?? 'Conversation'}</span>
                  <button
                    onClick={() => void deleteThread(activeThreadId)}
                    title="Supprimer la conversation"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-nabd-red hover:bg-nabd-red/10 transition"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="flex-1 p-4 space-y-3 max-h-[480px] overflow-y-auto">
                  {activeThread.map((m) => {
                    const isMe = m.from === user?.email;
                    return (
                      <div key={m._id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                            isMe
                              ? 'bg-nabd-green text-white rounded-br-sm'
                              : 'bg-slate-100 dark:bg-slate-800 rounded-bl-sm'
                          }`}
                        >
                          <div className={`text-[10px] mb-1 ${isMe ? 'text-white/80' : 'text-slate-500'}`}>
                            {m.direction === 'inbound'
                              ? `📩 De : ${m.from}`
                              : m.direction === 'outbound'
                              ? `📧 À : ${m.to}`
                              : `💬 ${m.from} → ${m.to}`}
                            {' · '}
                            {formatDateTime(m.created_at)}
                            {m.email_sent === false && (
                              <span className="ms-1 text-amber-600">(non envoyé)</span>
                            )}
                          </div>
                          <div className="whitespace-pre-wrap">{m.body}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={(e) => void reply(e)} className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <textarea
                    name="body"
                    rows={2}
                    required
                    placeholder="Écrire une réponse..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-nabd-green"
                  />
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                      <input type="checkbox" name="send_email" defaultChecked />
                      <Mail size={14} /> Envoyer aussi par email
                    </label>
                    <button
                      type="submit"
                      disabled={sending}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-nabd-green hover:bg-nabd-greenDark text-white text-sm disabled:opacity-50 transition"
                    >
                      <Reply size={14} /> Répondre
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'compose' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form
            onSubmit={(e) => void sendInternal(e)}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
          >
            <h3 className="font-semibold">Message à un utilisateur</h3>
            <select
              name="to_user_id"
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="">Choisir un utilisateur...</option>
              {users
                .filter((u) => u._id !== user?.id)
                .map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.full_name} ({u.email || u.phone})
                  </option>
                ))}
            </select>
            <input
              name="subject"
              required
              placeholder="Objet"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <textarea
              name="body"
              required
              rows={4}
              placeholder="Message..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" name="send_email" defaultChecked />
              <Mail size={14} /> Envoyer aussi par email
            </label>
            <button
              type="submit"
              disabled={sending}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-nabd-green hover:bg-nabd-greenDark text-white text-sm disabled:opacity-50 transition"
            >
              <Send size={14} /> Envoyer
            </button>
          </form>

          <form
            onSubmit={(e) => void sendExternal(e)}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
          >
            <h3 className="font-semibold">Email externe</h3>
            <input
              name="to"
              type="email"
              required
              placeholder="nimporte.qui@domaine.com"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              name="subject"
              required
              placeholder="Objet"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <textarea
              name="body"
              required
              rows={4}
              placeholder="Message..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-nabd-red hover:bg-nabd-red/90 text-white text-sm disabled:opacity-50 transition"
            >
              <Send size={14} /> Envoyer par email
            </button>
            <p className="text-xs text-slate-500">
              Vous pouvez envoyer à n'importe quelle adresse email (même inconnue de NABD).
              Le message est toujours enregistré dans la Boîte.
            </p>
          </form>
        </div>
      )}
    </div>
  );
}