export function formatDate(d?: string | null, locale = 'fr-FR') {
  if (!d) return '—';
  try { return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Africa/Nouakchott' }).format(new Date(d)); }
  catch { return d; }
}
export function formatDateTime(d?: string | null, locale = 'fr-FR') {
  if (!d) return '—';
  try { return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nouakchott' }).format(new Date(d)); }
  catch { return d; }
}
export function formatMRU(n: number) {
  return new Intl.NumberFormat('fr-MR', { style: 'currency', currency: 'MRU' }).format(n);
}
export function computeAge(birth?: string | null): number | null {
  if (!birth) return null;
  const b = new Date(birth); const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}