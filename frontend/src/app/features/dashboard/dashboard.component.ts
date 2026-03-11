import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../services/api.service';
import { Assessment, Report, PromptSet } from '../../shared/models';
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
  stats = { assessments: 0, reports: 0, promptSets: 0 };

  constructor(
    private api: ApiService,
    private router: Router,
    private store: Store,
  ) {}

  ngOnInit(): void {
    this.api.listPastAssessments().subscribe({
      next: (a) => {
        this.assessments = a;
        this.stats.assessments = a.length;
        this.inProgress = a.filter((x) => x.statusId === 1 || x.statusId === 2);
        this.published = a.filter((x) => x.statusId === 4 || x.statusId === 5);
      },
      error: () => {},
    });

    this.api.listReports().subscribe({
      next: (r) => {
        this.stats.reports = r.length;
      },
      error: () => {},
    });

    this.api.listPromptSets().subscribe({
      next: (p) => {
        this.stats.promptSets = p.length;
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
        this.stats.assessments = this.assessments.length;
      },
      error: () => {},
    });
  }

  downloadReport(id: string): void {
    this.router.navigate(['/reports'], { queryParams: { assessmentId: id } });
  }
}
