import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { ApiService } from '../../services/api.service';
import { Report } from '../../shared/models';
import { FileSizePipe } from '../../shared/pipes/file-size.pipe';
import { DateFormatPipe } from '../../shared/pipes/date-format.pipe';
import { ReportPreviewComponent } from '../../shared/components/report-preview/report-preview.component';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatButtonModule, MatIconModule, MatDialogModule,
    FileSizePipe, DateFormatPipe, ReportPreviewComponent,
  ],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent implements OnInit {
  reports: Report[] = [];
  previewHtml = '';
  previewingReport: Report | null = null;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.loadReports();
  }

  loadReports(): void {
    this.api.listReports().subscribe(r => this.reports = r);
  }

  previewReport(report: Report): void {
    this.previewingReport = report;
    this.api.previewReport(report.id).subscribe(html => this.previewHtml = html);
  }

  downloadReport(report: Report): void {
    this.api.downloadReport(report.id).subscribe(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = report.filename;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  closePreview(): void {
    this.previewingReport = null;
    this.previewHtml = '';
  }
}
