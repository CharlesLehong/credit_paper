import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../services/api.service';
import { Assessment } from '../../shared/models';
import { Store } from '@ngrx/store';
import { setAssessmentId } from '../../store/assessment/assessment.actions';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  assessments: Assessment[] = [];
  inProgress: Assessment[] = [];
  published: Assessment[] = [];

  constructor(
    private api: ApiService,
    private router: Router,
    private store: Store,
  ) {}

  ngOnInit(): void {
    this.api.listPastAssessments().subscribe({
      next: (a) => {
        this.assessments = a;
        this.inProgress = a.filter((x) => [1, 2, 3, 4].includes(x.statusId));
        this.published = a.filter((x) => x.statusId === 5);
      },
      error: () => {},
    });
  }

  viewAssessment(id: string): void {
    this.store.dispatch(setAssessmentId({ id }));
    this.router.navigate(['/quick-assessment'], { queryParams: { id } });
  }

  deleteAssessment(id: string): void {
    this.api.deleteAssessment(id).subscribe({
      next: () => {
        this.assessments = this.assessments.filter((a) => a.id !== id);
        this.inProgress = this.inProgress.filter((a) => a.id !== id);
        this.published = this.published.filter((a) => a.id !== id);
      },
      error: () => {},
    });
  }

  downloadReport(assessmentId: string): void {
    this.api.downloadAssessmentReport(assessmentId).subscribe({
      next: (blob) => {
        const assessment = this.assessments.find((a) => a.id === assessmentId);
        const filename = `${assessment?.reportName || 'report'}.html`;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => {},
    });
  }

  getStatusLabel(statusId: number): string {
    const labels: Record<number, string> = {
      1: 'Created',
      2: 'In-progress',
      3: 'Failed',
      4: 'Complete',
      5: 'Published',
    };
    return labels[statusId] || 'Unknown';
  }
}
