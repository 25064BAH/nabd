import { useState, type ReactElement } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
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
  Moon,
  Sun,
  Wifi,
  WifiOff,
  RefreshCw,
  Menu,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from './Logo';
import { WaveBackground } from './WaveBackground';
import { PhoneFab } from './PhoneFab';
import { useTheme } from '../hooks/useTheme';
import { useSyncStatus } from '../hooks/useSync';
import { currentUser, hasPermission, logout } from '../services/auth';
import { syncEngine } from '../sync/SyncEngine';
import { LanguageSwitcher } from './LanguageSwitcher';
import { getCurrentLanguage } from '../utils/language';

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
  { to: '/notifications', key: 'notifications', icon: Bell, perm: 'dashboard.view' },
  { to: '/admin', key: 'admin', icon: Shield, perm: 'admin.manage' },
];

export function Layout(): ReactElement {
  const { t } = useTranslation();
  const { dark, toggle } = useTheme();
  const sync = useSyncStatus();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const user = currentUser();
  const isRtl = getCurrentLanguage() === 'ar';

  const doLogout = async (): Promise<void> => {
    await logout();
    nav('/login');
  };

  return (
    <div
      className={`min-h-screen flex relative ${isRtl ? 'dir-rtl' : ''} bg-nabd-bg/80 dark:bg-nabd-ink/95`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <WaveBackground />

      <aside
        className={`fixed lg:static inset-y-0 start-0 z-50 w-64 flex flex-col bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-e border-slate-200 dark:border-slate-800 transform transition-transform ${
          open
            ? 'translate-x-0'
            : isRtl
            ? 'translate-x-full lg:translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <Logo size={40} withText />
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {ITEMS.filter((i) => hasPermission(i.perm)).map(({ to, key, icon: Icon }) => (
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
              <span>{t(`nav.${key}`)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0 bg-white/95 dark:bg-slate-900/95">
          <div className="text-xs text-slate-500 mb-2 break-all">
            {user?.full_name} · {user?.role}
            {user?.phone && (
              <div className="text-[11px] text-slate-400 break-all">{user.phone}</div>
            )}
          </div>
          <button
            onClick={() => void doLogout()}
            className="flex items-center gap-2 text-sm text-nabd-red hover:underline w-full"
          >
            <LogOut size={16} /> {t('app.logout')}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="sticky top-0 z-40 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between px-4 py-3">
            <button className="lg:hidden p-2" onClick={() => setOpen((o) => !o)}>
              <Menu size={20} />
            </button>

            <div className="flex items-center gap-2 text-sm">
              {sync.online ? (
                <Wifi size={16} className="text-nabd-green" />
              ) : (
                <WifiOff size={16} className="text-nabd-red" />
              )}
              <span className={sync.online ? 'text-nabd-green' : 'text-nabd-red'}>
                {sync.online ? t('app.online') : t('app.offline')}
              </span>
              {sync.pending > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs">
                  {sync.pending} {t('app.pending_sync')}
                </span>
              )}
              {sync.syncing && <RefreshCw size={14} className="animate-spin" />}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => void syncEngine.flush()}
                title="Synchroniser"
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RefreshCw size={18} />
              </button>
              <LanguageSwitcher />
              <button
                onClick={toggle}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                title={dark ? 'Light' : 'Dark'}
              >
                {dark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>

      {/* FAB téléphone — à l'intérieur du conteneur racine */}
      <PhoneFab phone={user?.phone ?? null} label={user?.full_name} />
    </div>
  );
}