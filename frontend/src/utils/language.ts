import i18n from 'i18next';

export type AppLanguage = 'fr' | 'ar' | 'en';

export function getCurrentLanguage(): AppLanguage {
  const lng = i18n.language?.slice(0, 2);
  if (lng === 'ar') return 'ar';
  if (lng === 'en') return 'en';
  return 'fr';
}

export function applyLanguage(lang: AppLanguage): void {
  void i18n.changeLanguage(lang);
  localStorage.setItem('nabd_lang', lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export function cycleLanguage(): AppLanguage {
  const current = getCurrentLanguage();
  const next: AppLanguage = current === 'fr' ? 'ar' : current === 'ar' ? 'en' : 'fr';
  applyLanguage(next);
  return next;
}