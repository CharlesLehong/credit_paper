import { Injectable } from '@angular/core';
import { HttpClient, HttpEventType, HttpEvent } from '@angular/common/http';
import { Observable, map, filter } from 'rxjs';

export interface UploadProgress {
  progress: number;
  complete: boolean;
  body?: any;
}

@Injectable({ providedIn: 'root' })
export class UploadService {
  constructor(private http: HttpClient) {}

  upload(url: string, formData: FormData): Observable<UploadProgress> {
    return this.http.post(url, formData, {
      reportProgress: true,
      observe: 'events',
    }).pipe(
      map((event: HttpEvent<any>) => {
        switch (event.type) {
          case HttpEventType.UploadProgress:
            return {
              progress: event.total ? Math.round((100 * event.loaded) / event.total) : 0,
              complete: false,
            };
          case HttpEventType.Response:
            return {
              progress: 100,
              complete: true,
              body: event.body,
            };
          default:
            return { progress: 0, complete: false };
        }
      }),
      filter(p => p.progress > 0 || p.complete)
    );
  }
}
