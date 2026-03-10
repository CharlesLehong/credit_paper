import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

@Component({
  selector: 'app-report-preview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './report-preview.component.html',
  styleUrl: './report-preview.component.scss',
})
export class ReportPreviewComponent {
  @Input() set html(value: string) {
    this._html = value;
    this.safeHtml = this.sanitizer.bypassSecurityTrustHtml(value || '');
  }

  _html = '';
  safeHtml: SafeHtml = '';

  constructor(private sanitizer: DomSanitizer) {}
}
