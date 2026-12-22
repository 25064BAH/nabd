import { useEffect, useRef, useState, type ReactElement } from 'react';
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
  X,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from './Logo';
import { WaveBackground } from './WaveBackground';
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
  const user = currentUser();
  const isRtl = getCurrentLanguage() === 'ar';

  const [fabOpen, setFabOpen] = useState(false);
  const fabRef = useRef<HTMLDivElement | null>(null);

  // Fermer le FAB si on clique en dehors
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (fabRef.current && !fabRef.current.contains(e.target as Node)) {
        setFabOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const doLogout = async (): Promise<void> => {
    setFabOpen(false);
    await logout();
    nav('/login');
  };

  const visibleItems = ITEMS.filter((i) => hasPermission(i.perm));

  // Mêmes liens pour le menu latéral (ordinateur) et le bouton flottant (téléphone)
  const links = (
    <nav className="space-y-1">
      {visibleItems.map(({ to, key, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={() => setFabOpen(false)}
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

      <button
        onClick={() => void doLogout()}
        className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-nabd-red hover:bg-nabd-red/10 w-full"
      >
        <LogOut size={18} /> {t('app.logout')}
      </button>
    </nav>
  );

  return (
    <div
      className={`min-h-screen flex flex-col relative lg:ps-64 ${isRtl ? 'dir-rtl' : ''} bg-nabd-bg/80 dark:bg-nabd-ink/95`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <WaveBackground />

      {/* MENU LATÉRAL : ordinateur uniquement */}
      <aside className="hidden lg:flex flex-col fixed inset-y-0 start-0 w-64 z-50 bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 print:hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <Logo size={36} withText />
        </div>
        <div className="flex-1 overflow-y-auto p-3">{links}</div>
        <div className="px-4 py-3 text-xs text-slate-500 border-t border-slate-200 dark:border-slate-800">
          {user?.full_name} · {user?.role}
        </div>
      </aside>

      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="lg:hidden">
            <Logo size={36} withText />
          </div>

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

      {/* CONTENU */}
      <main className="flex-1 p-4 md:p-6 overflow-x-hidden relative z-10 pb-28 lg:pb-6">
        <Outlet />
      </main>

      {/* FAB NAVIGATION : téléphone et tablette uniquement */}
      <div
        ref={fabRef}
        className={`fixed bottom-6 z-[60] ${isRtl ? 'left-6' : 'right-6'} lg:hidden print:hidden`}
      >
        {/* Panneau des liens */}
        {fabOpen && (
          <div className="mb-3 w-64 max-h-[70vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-2">
            <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-700 mb-1">
              {user?.full_name} · {user?.role}
            </div>

            {links}
          </div>
        )}

        {/* Bouton flottant */}
        <button
          onClick={() => setFabOpen((o) => !o)}
          aria-label="Menu de navigation"
          title="Menu"
          className="ms-auto flex items-center justify-center w-14 h-14 rounded-full bg-nabd-green hover:bg-nabd-greenDark text-white shadow-xl transition active:scale-95"
        >
          {fabOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
    </div>
  );
}