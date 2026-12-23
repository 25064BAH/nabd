import dns from 'dns/promises';
import net from 'net';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmailSyntax(email: string): boolean {
  if (!email || email.length > 254) return false;
  if (!EMAIL_REGEX.test(email)) return false;
  const [local, domain] = email.split('@');
  if (!local || local.length > 64) return false;
  if (!domain || domain.startsWith('-') || domain.endsWith('-')) return false;
  return true;
}

async function getMxHost(domain: string): Promise<string | null> {
  try {
    const records = await dns.resolveMx(domain);
    if (records.length) {
      records.sort((a, b) => a.priority - b.priority);
      return records[0].exchange;
    }
  } catch {
    /* pas de MX */
  }
  try {
    const a = await dns.resolve4(domain);
    if (a.length) return domain;
  } catch {
    /* rien */
  }
  return null;
}

/**
 * Vérifie réellement l'existence de l'adresse email via SMTP (RCPT TO).
 * Retourne { valid: true } si le serveur accepte l'adresse, sinon reason.
 */
export async function validateRealEmail(email: string): Promise<{ valid: boolean; reason?: string }> {
  if (!isValidEmailSyntax(email)) return { valid: false, reason: 'INVALID_EMAIL_SYNTAX' };

  const [local, domain] = email.toLowerCase().split('@');
  const mxHost = await getMxHost(domain);
  if (!mxHost) return { valid: false, reason: 'EMAIL_DOMAIN_NOT_FOUND' };

  return new Promise((resolve) => {
    const socket = net.createConnection({ host: mxHost, port: 25 });
    let stage = 0;
    let buffer = '';
    let finished = false;

    const finish = (valid: boolean, reason?: string): void => {
      if (finished) return;
      finished = true;
      try { socket.destroy(); } catch { /* ignore */ }
      resolve({ valid, reason });
    };

    const timeout = setTimeout(() => finish(false, 'EMAIL_VERIFICATION_TIMEOUT'), 10_000);

    socket.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const code = Number(line.slice(0, 3));
        if (Number.isNaN(code)) continue;

        if (stage === 0) {
          // 220 greeting
          if (code === 220) {
            stage = 1;
            socket.write(`EHLO nabd-verifier.local\r\n`);
          } else {
            clearTimeout(timeout);
            finish(false, 'SMTP_UNEXPECTED_GREETING');
          }
        } else if (stage === 1) {
          // 250 EHLO response (may be multi-line; wait for final line without '-')
          if (code === 250 && !line.startsWith('250-')) {
            stage = 2;
            socket.write(`MAIL FROM:<verify@${domain}>\r\n`);
          }
        } else if (stage === 2) {
          if (code === 250) {
            stage = 3;
            socket.write(`RCPT TO:<${email}>\r\n`);
          } else {
            clearTimeout(timeout);
            finish(false, 'SMTP_MAIL_FROM_REJECTED');
          }
        } else if (stage === 3) {
          clearTimeout(timeout);
          if (code === 250 || code === 251 || code === 252) {
            socket.write('QUIT\r\n');
            finish(true);
          } else if (code === 550 || code === 551 || code === 553) {
            finish(false, 'EMAIL_DOES_NOT_EXIST');
          } else if (code === 450 || code === 451 || code === 452) {
            finish(false, 'EMAIL_TEMP_REJECTED');
          } else {
            finish(false, `SMTP_REJECTED_${code}`);
          }
        }
      }
    });

    socket.on('error', () => {
      clearTimeout(timeout);
      finish(false, 'EMAIL_VERIFICATION_FAILED');
    });

    socket.on('close', () => {
      clearTimeout(timeout);
      if (!finished) finish(false, 'EMAIL_VERIFICATION_CLOSED');
    });
  });
}

/**
 * Variante non bloquante : vérifie seulement MX (utilisable si SMTP sortant bloqué).
 */
export async function emailDomainExists(email: string): Promise<boolean> {
  if (!isValidEmailSyntax(email)) return false;
  const domain = email.split('@')[1];
  const mx = await getMxHost(domain);
  return Boolean(mx);
}

