/**
 * Téléphone mauritanien : 8 chiffres, commence par 2, 3 ou 4.
 * Formats acceptés :
 *  - 44123456
 *  - +22244123456
 *  - 0022244123456
 *  - avec espaces / tirets / parenthèses
 */
const MAURITANIA_REGEX = /^(?:\+?222|00222)?([234]\d{7})$/;

export function normalizePhone(input: string): string {
  return (input || '').replace(/[\s\-().]/g, '');
}

export function isValidMauritaniaPhone(input: string): boolean {
  const cleaned = normalizePhone(input);
  if (!cleaned) return false;
  return MAURITANIA_REGEX.test(cleaned);
}

/** Retourne le format international +222XXXXXXXX */
export function formatMauritaniaPhone(input: string): string {
  const cleaned = normalizePhone(input);
  const m = cleaned.match(MAURITANIA_REGEX);
  if (!m) return input;
  return `+222${m[1]}`;
}