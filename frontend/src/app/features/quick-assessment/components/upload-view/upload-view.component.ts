import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { FileUploaderComponent } from '../../../../shared/components/file-uploader/file-uploader.component';
import { ApiService } from '../../../../services/api.service';
import { Pipeline } from '../../../../shared/models';

@Component({
  selector: 'app-upload-view',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatIconModule, FileUploaderComponent,
  ],
  templateUrl: './upload-view.component.html',
  styleUrl: './upload-view.component.scss',
})
export class UploadViewComponent implements OnInit {
  @Output() start = new EventEmitter<FormData>();

  companyName = '';
  reportName = '';
  websiteUrl = '';
  selectedPipelineId = '';
  pipelines: Pipeline[] = [];

  ratioFile: File | null = null;
  pdfFiles: File[] = [];

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.listPipelines().subscribe(p => {
      this.pipelines = p;
      const def = p.find(x => x.isDefault);
      if (def) this.selectedPipelineId = def.id;
    });
  }

  onRatioFile(files: File[]): void {
    this.ratioFile = files[0] || null;
  }

  onPdfFiles(files: File[]): void {
    this.pdfFiles = [...this.pdfFiles, ...files];
  }

  removePdf(index: number): void {
    this.pdfFiles.splice(index, 1);
  }

  submit(): void {
    if (!this.ratioFile || !this.companyName) return;

    const formData = new FormData();
    formData.append('ratio_file', this.ratioFile);
    for (const pdf of this.pdfFiles) {
      formData.append('pdf_files', pdf);
    }
    formData.append('company_name', this.companyName);
    formData.append('report_name', this.reportName || this.companyName);
    formData.append('website_url', this.websiteUrl);
    if (this.selectedPipelineId) {
      formData.append('pipeline_id', this.selectedPipelineId);
    }

    this.start.emit(formData);
  }

  get canSubmit(): boolean {
    return !!this.ratioFile && !!this.companyName.trim();
  }
}
