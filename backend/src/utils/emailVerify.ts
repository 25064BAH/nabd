import { validateRealEmail as smtpVerify, emailDomainExists, isValidEmailSyntax } from './emailValidator';
import { env } from '../config/env';

export async function verifyEmailExistence(email: string): Promise<{ valid: boolean; reason?: string }> {
  if (!isValidEmailSyntax(email)) return { valid: false, reason: 'INVALID_EMAIL_SYNTAX' };

  if (env.emailVerifyMode === 'off') return { valid: true };

  if (env.emailVerifyMode === 'dns') {
    const ok = await emailDomainExists(email);
    return ok ? { valid: true } : { valid: false, reason: 'EMAIL_DOMAIN_NOT_FOUND' };
  }

  // mode 'smtp' (défaut) : vérification réelle RCPT TO
  return smtpVerify(email);
}