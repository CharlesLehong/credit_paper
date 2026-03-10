import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logging';

export function error_handler(err: Error, req: Request, res: Response, _next: NextFunction): void {
  logger.error(`${req.method} ${req.path} — ${err.message}`, { stack: err.stack });

  const status_code = (err as any).statusCode || 500;
  res.status(status_code).json({
    error: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}
