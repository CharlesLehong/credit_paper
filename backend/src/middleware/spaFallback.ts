import { Request, Response, NextFunction } from 'express';
import * as path from 'path';
import * as fs from 'fs';

const frontend_dist_path = path.resolve(__dirname, '../../..', 'frontend', 'dist', 'frontend', 'browser');

export function spa_fallback(req: Request, res: Response, next: NextFunction): void {
  // Skip API routes and static files with extensions
  if (req.path.startsWith('/api/') || path.extname(req.path)) {
    next();
    return;
  }

  const index_path = path.join(frontend_dist_path, 'index.html');
  if (fs.existsSync(index_path)) {
    res.sendFile(index_path);
  } else {
    next();
  }
}
