import { Component, EventEmitter, Input, OnInit, Output, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Subscription } from 'rxjs';
import { LogStreamComponent } from '../../../../shared/components/log-stream/log-stream.component';
import { SseService } from '../../../../services/sse.service';

@Component({
  selector: 'app-generating-view',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatProgressBarModule, LogStreamComponent],
  templateUrl: './generating-view.component.html',
  styleUrl: './generating-view.component.scss',
})
export class GeneratingViewComponent implements OnInit, OnDestroy {
  @Input() assessmentId = '';
  @Output() complete = new EventEmitter<string>();

  isComplete = false;
  private sub?: Subscription;

  constructor(private sse: SseService) {}

  ngOnInit(): void {
    if (this.assessmentId) {
      this.sub = this.sse.connectAssessment(this.assessmentId).subscribe({
        next: (event) => {
          if (event.type === 'complete') {
            this.isComplete = true;
            this.complete.emit(this.assessmentId);
          }
        },
        complete: () => {
          if (!this.isComplete) {
            // Connection closed without complete event — poll status
            this.complete.emit(this.assessmentId);
          }
        },
      });
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
