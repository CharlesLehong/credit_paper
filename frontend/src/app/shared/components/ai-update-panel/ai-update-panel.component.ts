import { Component, ElementRef, EventEmitter, Input, Output, ViewChild, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { FileUploaderComponent } from '../file-uploader/file-uploader.component';
import { SectionChatMessage } from '../../models';

@Component({
  selector: 'app-ai-update-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule, FileUploaderComponent],
  templateUrl: './ai-update-panel.component.html',
  styleUrl: './ai-update-panel.component.scss',
})
export class AiUpdatePanelComponent implements OnChanges {
  @Input() currentHtml = '';
  @Input() proposedHtml: string | null = null;
  @Input() loading = false;
  @Input() messages: SectionChatMessage[] = [];
  @Output() requestUpdate = new EventEmitter<{ instruction: string; files: File[] }>();
  @Output() acceptProposal = new EventEmitter<void>();
  @Output() rejectProposal = new EventEmitter<void>();
  @Output() loadChat = new EventEmitter<void>();

  @ViewChild('chatScroll') chatScroll!: ElementRef<HTMLDivElement>;

  instruction = '';
  evidenceFiles: File[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['messages']) {
      setTimeout(() => this.scrollToBottom(), 50);
    }
  }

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

  /** Whether the latest model message is a pending proposal (not yet accepted/rejected) */
  isPendingProposal(msg: SectionChatMessage): boolean {
    if (msg.chatRoleId !== 2) return false;
    if (!this.proposedHtml) return false;
    // The pending proposal is the last model message
    const modelMessages = this.messages.filter(m => m.chatRoleId === 2);
    return modelMessages.length > 0 && modelMessages[modelMessages.length - 1].id === msg.id;
  }

  private scrollToBottom(): void {
    if (this.chatScroll?.nativeElement) {
      const el = this.chatScroll.nativeElement;
      el.scrollTop = el.scrollHeight;
    }
  }
}
