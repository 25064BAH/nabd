import { Request, Response, NextFunction } from 'express';
import { verifyAccess } from '../utils/jwt';

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'UNAUTHENTICATED' });
  try {
    const p = verifyAccess(header.slice(7));
    req.user = {
      id: p.sub,
      email: p.email ?? '',
      role: p.role,
      permissions: p.permissions,
    };
    next();
  } catch {
    res.status(401).json({ error: 'INVALID_TOKEN' });
  }
}

export function requirePermission(perm: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });
    if (req.user.role === 'admin' || req.user.permissions.includes(perm)) return next();
    res.status(403).json({ error: 'FORBIDDEN', required: perm });
  };
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'UNAUTHENTICATED' });
    if (roles.includes(req.user.role) || req.user.role === 'admin') return next();
    res.status(403).json({ error: 'FORBIDDEN_ROLE' });
  };
}