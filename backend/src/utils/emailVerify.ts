import { isValidEmailSyntax } from './emailValidator';

/**
 * Mode OPEN : on accepte n'importe quel email syntaxiquement valide.
 * (Le mode DNS/MX reste disponible si EMAIL_VERIFY_MODE=dns/smtp.)
 */
export async function verifyEmailExistence(email: string): Promise<{ valid: boolean; reason?: string }> {
  if (!isValidEmailSyntax(email)) return { valid: false, reason: 'INVALID_EMAIL_SYNTAX' };
  return { valid: true };
}