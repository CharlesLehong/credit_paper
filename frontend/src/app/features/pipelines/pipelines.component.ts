import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService } from '../../services/api.service';
import { Pipeline, PipelineFile, PromptSet } from '../../shared/models';
import { FileUploaderComponent } from '../../shared/components/file-uploader/file-uploader.component';
import { DateFormatPipe } from '../../shared/pipes/date-format.pipe';

@Component({
  selector: 'app-pipelines',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatCheckboxModule,
    MatTooltipModule, DateFormatPipe, FileUploaderComponent,
  ],
  templateUrl: './pipelines.component.html',
  styleUrl: './pipelines.component.scss',
})
export class PipelinesComponent implements OnInit {
  pipelines: Pipeline[] = [];
  promptSets: PromptSet[] = [];
  showForm = false;
  editingId: string | null = null;

  // File management
  expandedPipelineId: string | null = null;
  pipelineFiles: PipelineFile[] = [];
  uploadFileTypeId = 1;
  uploadFiles: File[] = [];
  previewContent: string | null = null;
  previewFileId: string | null = null;

  fileTypeOptions = [
    { id: 1, name: 'Example' },
    { id: 2, name: 'Audit' },
    { id: 3, name: 'Prompt' },
    { id: 4, name: 'Comparison' },
  ];

  form = {
    name: '',
    model: 'gemini-2.5-flash',
    audit: false,
    compare: false,
    promptSetId: '' as string | null,
    isDefault: false,
  };

  // Files staged in the form (pending upload on save)
  formFileTypeId = 1;
  formStagedFiles: { file: File; typeId: number }[] = [];
  formExistingFiles: PipelineFile[] = [];

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.load();
    this.api.listPromptSets().subscribe(s => this.promptSets = s);
  }

  load(): void {
    this.api.listPipelines().subscribe(p => this.pipelines = p);
  }

  openCreate(): void {
    this.editingId = null;
    this.form = { name: '', model: 'gemini-2.5-flash', audit: false, compare: false, promptSetId: '', isDefault: false };
    this.formStagedFiles = [];
    this.formExistingFiles = [];
    this.formFileTypeId = 1;
    this.showForm = true;
  }

  openEdit(p: Pipeline): void {
    this.editingId = p.id;
    this.form = {
      name: p.name,
      model: p.model,
      audit: p.audit,
      compare: p.compare,
      promptSetId: p.promptSetId || '',
      isDefault: p.isDefault,
    };
    this.formStagedFiles = [];
    this.formFileTypeId = 1;
    this.formExistingFiles = p.files || [];
    if (this.formExistingFiles.length === 0) {
      this.api.listPipelineFiles(p.id).subscribe(f => this.formExistingFiles = f);
    }
    this.showForm = true;
  }

  save(): void {
    if (!this.form.name || !this.form.model) return;

    const data = {
      name: this.form.name,
      model: this.form.model,
      audit: this.form.audit,
      compare: this.form.compare,
      promptSetId: this.form.promptSetId || null,
      isDefault: this.form.isDefault,
    };

    const req$ = this.editingId
      ? this.api.updatePipeline(this.editingId, data)
      : this.api.createPipeline(data);

    req$.subscribe(pipeline => {
      const pipelineId = pipeline.id || this.editingId!;
      if (this.formStagedFiles.length > 0) {
        this.uploadStagedFiles(pipelineId, () => {
          this.showForm = false;
          this.load();
        });
      } else {
        this.showForm = false;
        this.load();
      }
    });
  }

  private uploadStagedFiles(pipelineId: string, onComplete: () => void): void {
    // Group staged files by type
    const byType = new Map<number, File[]>();
    for (const sf of this.formStagedFiles) {
      const arr = byType.get(sf.typeId) || [];
      arr.push(sf.file);
      byType.set(sf.typeId, arr);
    }

    const entries = Array.from(byType.entries());
    let remaining = entries.length;
    if (remaining === 0) { onComplete(); return; }

    for (const [typeId, files] of entries) {
      const formData = new FormData();
      formData.append('fileTypeId', String(typeId));
      for (const file of files) {
        formData.append('files', file);
      }
      this.api.uploadPipelineFiles(pipelineId, formData).subscribe(() => {
        remaining--;
        if (remaining === 0) onComplete();
      });
    }
  }

  stageFormFiles(files: File[]): void {
    for (const file of files) {
      this.formStagedFiles.push({ file, typeId: this.formFileTypeId });
    }
  }

  removeStagedFile(index: number): void {
    this.formStagedFiles.splice(index, 1);
  }

  removeExistingFile(pipelineId: string, fileId: string): void {
    this.api.deletePipelineFile(pipelineId, fileId).subscribe(() => {
      this.formExistingFiles = this.formExistingFiles.filter(f => f.id !== fileId);
    });
  }

  cancel(): void {
    this.showForm = false;
  }

  setDefault(id: string): void {
    this.api.setDefaultPipeline(id).subscribe(() => this.load());
  }

  deletePipeline(id: string): void {
    this.api.deletePipeline(id).subscribe(() => this.load());
  }

  toggleFiles(pipelineId: string): void {
    if (this.expandedPipelineId === pipelineId) {
      this.expandedPipelineId = null;
      this.pipelineFiles = [];
      this.previewContent = null;
      this.previewFileId = null;
    } else {
      this.expandedPipelineId = pipelineId;
      this.loadFiles(pipelineId);
    }
  }

  loadFiles(pipelineId: string): void {
    this.api.listPipelineFiles(pipelineId).subscribe(f => this.pipelineFiles = f);
  }

  onUploadFilesSelected(files: File[]): void {
    this.uploadFiles = files;
  }

  uploadFilesToPipeline(): void {
    if (!this.expandedPipelineId || this.uploadFiles.length === 0) return;

    const formData = new FormData();
    formData.append('fileTypeId', String(this.uploadFileTypeId));
    for (const file of this.uploadFiles) {
      formData.append('files', file);
    }

    this.api.uploadPipelineFiles(this.expandedPipelineId, formData).subscribe(() => {
      this.uploadFiles = [];
      this.loadFiles(this.expandedPipelineId!);
    });
  }

  previewFile(pipelineId: string, fileId: string): void {
    if (this.previewFileId === fileId) {
      this.previewContent = null;
      this.previewFileId = null;
      return;
    }
    this.api.previewPipelineFile(pipelineId, fileId).subscribe(content => {
      this.previewContent = content;
      this.previewFileId = fileId;
    });
  }

  deleteFile(pipelineId: string, fileId: string): void {
    this.api.deletePipelineFile(pipelineId, fileId).subscribe(() => {
      this.loadFiles(pipelineId);
      if (this.previewFileId === fileId) {
        this.previewContent = null;
        this.previewFileId = null;
      }
    });
  }

  getFileTypeName(typeId: number): string {
    return this.fileTypeOptions.find(t => t.id === typeId)?.name || 'Unknown';
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}
