import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { FileUploaderComponent } from '../file-uploader/file-uploader.component';

@Component({
  selector: 'app-ai-update-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, MatTabsModule, MatButtonModule, MatIconModule, FileUploaderComponent],
  templateUrl: './ai-update-panel.component.html',
  styleUrl: './ai-update-panel.component.scss',
})
export class AiUpdatePanelComponent {
  @Input() currentHtml = '';
  @Input() proposedHtml: string | null = null;
  @Input() loading = false;
  @Output() requestUpdate = new EventEmitter<{ instruction: string; files: File[] }>();
  @Output() acceptProposal = new EventEmitter<void>();
  @Output() rejectProposal = new EventEmitter<void>();

  instruction = '';
  evidenceFiles: File[] = [];

  onFilesSelected(files: File[]): void {
    this.evidenceFiles = [...this.evidenceFiles, ...files];
  }

  removeFile(index: number): void {
    this.evidenceFiles.splice(index, 1);
  }

  submit(): void {
    if (!this.instruction.trim()) return;
    this.requestUpdate.emit({ instruction: this.instruction, files: this.evidenceFiles });
    this.instruction = '';
    this.evidenceFiles = [];
  }
}
