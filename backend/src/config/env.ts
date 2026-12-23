import dotenv from 'dotenv';
dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',

  mongo: {
    uri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nabd',
    db: process.env.MONGODB_DB ?? 'nabd',
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev_access',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev_refresh',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS ?? 7),
  },

  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',

  smtp: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
  },

  mailFrom: process.env.MAIL_FROM ?? 'NABD <no-reply@nabd.mr>',
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',

  emailVerifyMode: (process.env.EMAIL_VERIFY_MODE ?? 'dns') as 'smtp' | 'dns' | 'off',

  /** Web Push (VAPID) */
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY ?? '',
    privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
    subject: process.env.VAPID_SUBJECT ?? 'mailto:no-reply@nabd.mr',
  },
};

export function isMailConfigured(): boolean {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

export function isPushConfigured(): boolean {
  return Boolean(env.vapid.publicKey && env.vapid.privateKey);
}