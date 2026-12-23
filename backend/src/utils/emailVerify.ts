import { isValidEmailSyntax } from './emailValidator';

/**
 * Mode OPEN : accepte n'importe quel email syntaxiquement valide.
 * (Le mode DNS/MX n'est plus appliqué ici.)
 */
export async function verifyEmailExistence(email: string): Promise<{ valid: boolean; reason?: string }> {
  if (!isValidEmailSyntax(email)) {
    return { valid: false, reason: 'INVALID_EMAIL_SYNTAX' };
  }
  return { valid: true };
}