import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { SseEvent } from '../shared/models';

@Injectable({ providedIn: 'root' })
export class SseService {
  connect(url: string): Observable<SseEvent> {
    return new Observable(subscriber => {
      const source = new EventSource(url);

      source.addEventListener('log', (e: MessageEvent) => {
        subscriber.next({ type: 'log', data: e.data });
      });

      source.addEventListener('stage', (e: MessageEvent) => {
        subscriber.next({ type: 'stage', data: e.data });
      });

      source.addEventListener('section', (e: MessageEvent) => {
        subscriber.next({ type: 'section', data: e.data });
      });

      source.addEventListener('complete', (e: MessageEvent) => {
        subscriber.next({ type: 'complete', data: e.data });
        subscriber.complete();
        source.close();
      });

      source.addEventListener('error', () => {
        subscriber.next({ type: 'error', data: 'SSE connection error' });
      });

      source.onerror = () => {
        // EventSource auto-reconnects on error, only close on final
        if (source.readyState === EventSource.CLOSED) {
          subscriber.complete();
        }
      };

      return () => {
        source.close();
      };
    });
  }

  connectAssessment(taskId: string): Observable<SseEvent> {
    return this.connect(`/api/assessment/${taskId}/logs`);
  }

  connectPipeline(taskId: string): Observable<SseEvent> {
    return this.connect(`/api/pipeline/${taskId}/logs`);
  }
}
