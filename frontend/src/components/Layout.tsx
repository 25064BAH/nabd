import type { ReactElement } from 'react';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Moon, Sun, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { Logo } from './Logo';
import { WaveBackground } from './WaveBackground';
import { NavFab } from './NavFab';
import { useTheme } from '../hooks/useTheme';
import { useSyncStatus } from '../hooks/useSync';
import { syncEngine } from '../sync/SyncEngine';
import { LanguageSwitcher } from './LanguageSwitcher';
import { getCurrentLanguage } from '../utils/language';

export function Layout(): ReactElement {
  const { t } = useTranslation();
  const { dark, toggle } = useTheme();
  const sync = useSyncStatus();
  const isRtl = getCurrentLanguage() === 'ar';

  return (
    <div
      className={`min-h-screen flex flex-col relative ${isRtl ? 'dir-rtl' : ''} bg-nabd-bg/80 dark:bg-nabd-ink/95`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <WaveBackground />

      <header className="sticky top-0 z-40 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between px-4 py-3">
          <Logo size={36} withText />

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

      <main className="flex-1 p-4 md:p-6 overflow-x-hidden relative z-10 pb-28">
        <Outlet />
      </main>

      {/* FAB navigation (séparé dans NavFab) */}
      <NavFab />
    </div>
  );
}