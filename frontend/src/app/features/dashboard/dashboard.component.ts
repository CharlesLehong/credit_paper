import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { ApiService } from '../../services/api.service';
import { Assessment, Report, PromptSet } from '../../shared/models';
import { DateFormatPipe } from '../../shared/pipes/date-format.pipe';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, MatCardModule, MatIconModule, MatButtonModule, DateFormatPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  recentAssessments: Assessment[] = [];
  recentReports: Report[] = [];
  promptSets: PromptSet[] = [];
  stats = { assessments: 0, reports: 0, promptSets: 0 };

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.listPastAssessments().subscribe({
      next: (a) => {
        this.recentAssessments = a.slice(0, 5);
        this.stats.assessments = a.length;
      },
      error: () => {},
    });

    this.api.listReports().subscribe({
      next: (r) => {
        this.recentReports = r.slice(0, 5);
        this.stats.reports = r.length;
      },
      error: () => {},
    });

    this.api.listPromptSets().subscribe({
      next: (p) => {
        this.promptSets = p;
        this.stats.promptSets = p.length;
      },
      error: () => {},
    });
  }
}
