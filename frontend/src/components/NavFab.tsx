import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  FileText,
  Pill,
  Warehouse,
  UserCog,
  Building2,
  BarChart3,
  Bell,
  Shield,
  LogOut,
  Menu,
  X,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../services/api';
import { currentUser, hasPermission, logout } from '../services/auth';
import { getCurrentLanguage } from '../utils/language';
import { useRealtime } from '../hooks/useRealtime';

interface NavItem {
  to: string;
  key: string;
  icon: LucideIcon;
  perm: string;
}

const ITEMS: NavItem[] = [
  { to: '/dashboard', key: 'dashboard', icon: LayoutDashboard, perm: 'dashboard.view' },
  { to: '/patients', key: 'patients', icon: Users, perm: 'patients.read' },
  { to: '/consultations', key: 'consultations', icon: Stethoscope, perm: 'consultations.read' },
  { to: '/prescriptions', key: 'prescriptions', icon: FileText, perm: 'prescriptions.read' },
  { to: '/pharmacy', key: 'pharmacy', icon: Pill, perm: 'pharmacy.read' },
  { to: '/inventory', key: 'inventory', icon: Warehouse, perm: 'pharmacy.read' },
  { to: '/staff', key: 'staff', icon: UserCog, perm: 'admin.manage' },
  { to: '/departments', key: 'departments', icon: Building2, perm: 'departments.manage' },
  { to: '/reports', key: 'reports', icon: BarChart3, perm: 'reports.view' },
  { to: '/notifications', key: 'messages', icon: Bell, perm: 'dashboard.view' },
  { to: '/admin', key: 'admin', icon: Shield, perm: 'admin.manage' },
];

export function NavFab(): ReactElement {
  const { t } = useTranslation();
  const nav = useNavigate();
  const user = currentUser();
  const isRtl = getCurrentLanguage() === 'ar';

  const [open, setOpen] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const refreshCount = useCallback(async () => {
    try {
      const res = await api.get<{ unread_messages?: number }>('/notifications');
      setUnreadMessages(res.data.unread_messages ?? 0);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void refreshCount();
    const interval = setInterval(refreshCount, 30_000);
    return () => clearInterval(interval);
  }, [refreshCount]);

  // Temps réel : mise à jour du compteur dès qu'un événement arrive
  useRealtime(() => {
    void refreshCount();
  });

  const doLogout = async (): Promise<void> => {
    setOpen(false);
    await logout();
    nav('/login');
  };

  const visible = ITEMS.filter((i) => hasPermission(i.perm));

  return (
    <div ref={ref} className={`fixed bottom-6 z-[70] ${isRtl ? 'left-6' : 'right-6'} print:hidden`}>
      {open && (
        <div className="mb-3 w-64 max-h-[70vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-2">
          <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-700 mb-1 break-all">
            {user?.full_name} · {user?.role}
          </div>
          <nav className="space-y-1">
            {visible.map(({ to, key, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${
                    isActive
                      ? 'bg-nabd-green text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`
                }
              >
                <Icon size={18} />
                <span className="flex-1">{t(`nav.${key}`)}</span>
                {key === 'messages' && unreadMessages > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-nabd-red text-white text-[10px] font-bold">
                    {unreadMessages}
                  </span>
                )}
              </NavLink>
            ))}
            <button
              onClick={() => void doLogout()}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-nabd-red hover:bg-nabd-red/10 w-full"
            >
              <LogOut size={18} /> {t('app.logout')}
            </button>
          </nav>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Navigation"
        title="Menu"
        className="relative ms-auto flex items-center justify-center w-14 h-14 rounded-full bg-nabd-green hover:bg-nabd-greenDark text-white shadow-xl transition active:scale-95"
      >
        {open ? <X size={24} /> : <Menu size={24} />}
        {!open && unreadMessages > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-nabd-red text-white text-[11px] font-bold flex items-center justify-center">
            {unreadMessages}
          </span>
        )}
      </button>
    </div>
  );
}