import { Request, Response, NextFunction } from 'express';
import * as path from 'path';
import * as fs from 'fs';

const frontendDistPath = path.resolve(__dirname, '../../..', 'frontend', 'dist', 'frontend', 'browser');

export function spaFallback(req: Request, res: Response, next: NextFunction): void {
  // Skip API routes and static files with extensions
  if (req.path.startsWith('/api/') || path.extname(req.path)) {
    next();
    return;
  }

  const indexPath = path.join(frontendDistPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    next();
  }
}
