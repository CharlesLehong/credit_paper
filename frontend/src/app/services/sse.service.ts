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
        source.close();
        subscriber.complete();
      });

      // Server-sent error event (from backend pushLog('error', ...))
      source.addEventListener('error', (e: MessageEvent) => {
        subscriber.next({ type: 'error', data: e.data });
        source.close();
        subscriber.complete();
      });

      // Connection-level error (network, 404, etc.)
      source.onerror = () => {
        if (source.readyState === EventSource.CLOSED) {
          subscriber.complete();
        }
        // EventSource.CONNECTING = auto-reconnecting, don't spam errors
        // Only close if the connection fully failed
        if (source.readyState === EventSource.CLOSED) {
          source.close();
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
