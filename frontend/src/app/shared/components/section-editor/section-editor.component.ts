import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-section-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule],
  templateUrl: './section-editor.component.html',
  styleUrl: './section-editor.component.scss',
})
export class SectionEditorComponent implements OnChanges {
  @Input() html = '';
  @Input() title = '';
  @Input() status = 'pending';
  @Input() readonly = false;
  @Output() htmlChange = new EventEmitter<string>();
  @Output() save = new EventEmitter<string>();
  @Output() approve = new EventEmitter<void>();
  @Output() reset = new EventEmitter<void>();

  editableHtml = '';
  isEditing = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['html']) {
      this.editableHtml = this.html;
    }
  }

  startEditing(): void {
    if (this.readonly) return;
    this.isEditing = true;
  }

  saveChanges(): void {
    this.save.emit(this.editableHtml);
    this.isEditing = false;
  }

  cancelEdit(): void {
    this.editableHtml = this.html;
    this.isEditing = false;
  }

  onApprove(): void {
    this.approve.emit();
  }

  onReset(): void {
    this.reset.emit();
  }
}
