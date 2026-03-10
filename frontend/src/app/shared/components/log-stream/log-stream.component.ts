import { Component, ElementRef, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { SseService } from '../../../services/sse.service';
import { SseEvent } from '../../models';

@Component({
  selector: 'app-log-stream',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './log-stream.component.html',
  styleUrl: './log-stream.component.scss',
})
export class LogStreamComponent implements OnInit, OnDestroy {
  @Input() taskId = '';
  @Input() type: 'assessment' | 'pipeline' = 'assessment';
  @ViewChild('logContainer') logContainer!: ElementRef<HTMLDivElement>;

  logs: string[] = [];
  connected = false;
  complete = false;
  private sub?: Subscription;

  constructor(private sse: SseService) {}

  ngOnInit(): void {
    if (this.taskId) {
      this.connect();
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  connect(): void {
    const source$ = this.type === 'pipeline'
      ? this.sse.connectPipeline(this.taskId)
      : this.sse.connectAssessment(this.taskId);

    this.connected = true;
    this.sub = source$.subscribe({
      next: (event: SseEvent) => {
        if (event.type === 'log' && event.data) {
          this.logs.push(event.data);
          this.scrollToBottom();
        } else if (event.type === 'stage' && event.data) {
          try {
            const stage = JSON.parse(event.data);
            this.logs.push(`[${stage.stage}] ${stage.status}`);
          } catch {
            this.logs.push(event.data);
          }
          this.scrollToBottom();
        } else if (event.type === 'complete') {
          this.logs.push('--- Complete ---');
          this.complete = true;
          this.connected = false;
        } else if (event.type === 'error' && event.data) {
          this.logs.push(`ERROR: ${event.data}`);
        }
      },
      complete: () => {
        this.connected = false;
      },
      error: () => {
        this.connected = false;
        this.logs.push('Connection lost');
      },
    });
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.logContainer?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 0);
  }
}
