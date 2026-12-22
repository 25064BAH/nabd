import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'VALIDATION', details: err.errors });
  }
  console.error(err);
  res.status(err.status ?? 500).json({ error: err.code ?? 'SERVER_ERROR', message: err.message });
}