import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ApiService } from '../../services/api.service';
import { LogStreamComponent } from '../../shared/components/log-stream/log-stream.component';
import { FileUploaderComponent } from '../../shared/components/file-uploader/file-uploader.component';
import { PromptSet } from '../../shared/models';

@Component({
  selector: 'app-pipeline',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    LogStreamComponent, FileUploaderComponent,
  ],
  templateUrl: './pipeline.component.html',
  styleUrl: './pipeline.component.scss',
})
export class PipelineComponent implements OnInit {
  stages = [
    { id: 'parse', label: 'Parse Documents', checked: true },
    { id: 'business_desc', label: 'Business Description', checked: false },
    { id: 'generate', label: 'Generate Report', checked: true },
    { id: 'audit', label: 'Audit Review', checked: false },
    { id: 'compare', label: 'Compare Reports', checked: false },
    { id: 'convert', label: 'Convert Output', checked: false },
  ];

  companyName = '';
  websiteUrl = '';
  selectedModel = 'gemini-2.5-flash';
  selectedPromptSet = '';
  promptSets: PromptSet[] = [];

  inputFiles: File[] = [];
  humanReportFile: File | null = null;
  taskId: string | null = null;
  running = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.listPromptSets().subscribe(s => this.promptSets = s);
  }

  onInputFiles(files: File[]): void {
    this.inputFiles = [...this.inputFiles, ...files];
  }

  onHumanReport(files: File[]): void {
    this.humanReportFile = files[0] || null;
  }

  run(): void {
    const selectedStages = this.stages.filter(s => s.checked).map(s => s.id);
    if (selectedStages.length === 0) return;

    const formData = new FormData();
    formData.append('stages', JSON.stringify(selectedStages));
    formData.append('company_name', this.companyName);
    formData.append('website_url', this.websiteUrl);
    formData.append('model', this.selectedModel);
    formData.append('prompt_set', this.selectedPromptSet);

    for (const file of this.inputFiles) {
      formData.append('input_files', file);
    }
    if (this.humanReportFile) {
      formData.append('human_report', this.humanReportFile);
    }

    this.running = true;
    this.api.runPipeline(formData).subscribe({
      next: ({ taskId }) => { this.taskId = taskId; },
      error: () => { this.running = false; },
    });
  }

  removeInputFile(index: number): void {
    this.inputFiles.splice(index, 1);
  }
}
