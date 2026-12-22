import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  permissions: string[];
}

export function signAccess(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessTtl as jwt.SignOptions['expiresIn'],
  });
}

export function signRefresh(sub: string): string {
  return jwt.sign({ sub }, env.jwt.refreshSecret, {
    expiresIn: `${env.jwt.refreshTtlDays}d` as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAccess(token: string): JwtPayload {
  return jwt.verify(token, env.jwt.accessSecret) as JwtPayload;
}

export function verifyRefresh(token: string): { sub: string } {
  return jwt.verify(token, env.jwt.refreshSecret) as { sub: string };
}