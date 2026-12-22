import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import './index.css';
import './i18n';
import { initLocalData } from './db/database';
import { syncEngine } from './sync/SyncEngine';
import { currentUser, getDeviceId } from './services/auth';
import { applyLanguage, getCurrentLanguage } from './utils/language';

async function bootstrap(): Promise<void> {
  getDeviceId();
  await initLocalData();

  // Appliquer la langue sauvegardée (fr/ar/en) + direction
  applyLanguage(getCurrentLanguage());

  // Appliquer le thème sauvegardé
  const savedTheme = localStorage.getItem('nabd_theme');
  if (savedTheme === 'dark') {
    document.documentElement.classList.add('dark');
  } else if (savedTheme === 'light') {
    document.documentElement.classList.remove('dark');
  }

  if (currentUser()) void syncEngine.flush();

  const rootElement = document.getElementById('root');
  if (!rootElement) throw new Error('Root element #root not found');

  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

void bootstrap();