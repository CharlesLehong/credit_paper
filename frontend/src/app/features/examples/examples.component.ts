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
  previewingName = '';
  showUpload = false;

  uploadForm = { displayName: '' };
  uploadFiles: File[] = [];

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.loadExamples();
  }

  loadExamples(): void {
    this.api.listExamples().subscribe(e => this.examples = e);
  }

  preview(id: string, name: string): void {
    this.previewingName = name;
    this.api.previewExample(id).subscribe(content => this.previewContent = content);
  }

  deleteExample(id: string): void {
    this.api.deleteExample(id).subscribe(() => this.loadExamples());
  }

  onFilesSelected(files: File[]): void {
    this.uploadFiles = files;
  }

  upload(): void {
    if (!this.uploadForm.displayName || !this.uploadFiles.length) return;

    const formData = new FormData();
    formData.append('displayName', this.uploadForm.displayName);
    for (const file of this.uploadFiles) {
      formData.append('files', file);
    }

    this.api.uploadExample(formData).subscribe(() => {
      this.showUpload = false;
      this.uploadForm = { displayName: '' };
      this.uploadFiles = [];
      this.loadExamples();
    });
  }
}
