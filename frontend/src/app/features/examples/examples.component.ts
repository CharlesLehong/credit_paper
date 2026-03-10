import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiService } from '../../services/api.service';
import { Example } from '../../shared/models';
import { DateFormatPipe } from '../../shared/pipes/date-format.pipe';
import { FileUploaderComponent } from '../../shared/components/file-uploader/file-uploader.component';

@Component({
  selector: 'app-examples',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, DateFormatPipe, FileUploaderComponent,
  ],
  templateUrl: './examples.component.html',
  styleUrl: './examples.component.scss',
})
export class ExamplesComponent implements OnInit {
  examples: Example[] = [];
  previewContent = '';
  previewingPrefix = '';
  showUpload = false;

  uploadForm = { prefix: '', displayName: '' };
  uploadFiles: File[] = [];

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.loadExamples();
  }

  loadExamples(): void {
    this.api.listExamples().subscribe(e => this.examples = e);
  }

  preview(prefix: string): void {
    this.previewingPrefix = prefix;
    this.api.previewExample(prefix).subscribe(content => this.previewContent = content);
  }

  deleteExample(prefix: string): void {
    this.api.deleteExample(prefix).subscribe(() => this.loadExamples());
  }

  onFilesSelected(files: File[]): void {
    this.uploadFiles = files;
  }

  upload(): void {
    if (!this.uploadForm.prefix || !this.uploadForm.displayName || !this.uploadFiles.length) return;

    const formData = new FormData();
    formData.append('prefix', this.uploadForm.prefix);
    formData.append('displayName', this.uploadForm.displayName);
    for (const file of this.uploadFiles) {
      formData.append('files', file);
    }

    this.api.uploadExample(formData).subscribe(() => {
      this.showUpload = false;
      this.uploadForm = { prefix: '', displayName: '' };
      this.uploadFiles = [];
      this.loadExamples();
    });
  }
}
