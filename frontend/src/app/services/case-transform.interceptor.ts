import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs/operators';

function snakeToCamel(str: string): string {
  return str.replace(/_([a-z0-9])/g, (_, char) => char.toUpperCase());
}

function camelToSnake(str: string): string {
  return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
}

function transformKeys(obj: unknown, transformer: (key: string) => string): unknown {
  if (Array.isArray(obj)) {
    return obj.map(item => transformKeys(item, transformer));
  }
  if (obj !== null && typeof obj === 'object' && !(obj instanceof Date) && !(obj instanceof Blob) && !(obj instanceof FormData)) {
    return Object.keys(obj as Record<string, unknown>).reduce((acc, key) => {
      acc[transformer(key)] = transformKeys((obj as Record<string, unknown>)[key], transformer);
      return acc;
    }, {} as Record<string, unknown>);
  }
  return obj;
}

export const caseTransformInterceptor: HttpInterceptorFn = (req, next) => {
  // Transform request body from camelCase to snake_case (skip FormData)
  let transformedReq = req;
  if (req.body && typeof req.body === 'object' && !(req.body instanceof FormData)) {
    transformedReq = req.clone({
      body: transformKeys(req.body, camelToSnake),
    });
  }

  return next(transformedReq).pipe(
    map(event => {
      if (event instanceof HttpResponse && event.body && typeof event.body === 'object') {
        return event.clone({
          body: transformKeys(event.body, snakeToCamel),
        });
      }
      return event;
    })
  );
};
