/**
 * Validation téléphone souple : accepte tout numéro plausible.
 * - 6 à 15 chiffres
 * - peut commencer par +, 00, ou chiffres
 * - espaces, tirets, parenthèses, points autorisés
 */
const PHONE_REGEX = /^\+?[0-9\s\-().]{6,20}$/;

export function normalizePhone(input: string): string {
  return (input || '').replace(/[\s\-().]/g, '');
}

export function isValidMauritaniaPhone(input: string): boolean {
  const raw = (input || '').trim();
  if (!raw) return false;
  if (!PHONE_REGEX.test(raw)) return false;

  const digits = raw.replace(/\D/g, '');
  // 6 à 15 chiffres, commence par un chiffre (pas de 0 seul)
  if (digits.length < 6 || digits.length > 15) return false;
  return true;
}

/** Retourne une forme canonique : chiffres + éventuel + initial. */
export function formatMauritaniaPhone(input: string): string {
  const raw = (input || '').trim();
  if (!raw) return raw;
  if (raw.startsWith('+')) {
    const digits = raw.slice(1).replace(/\D/g, '');
    return `+${digits}`;
  }
  const digits = raw.replace(/\D/g, '');
  return digits;
}