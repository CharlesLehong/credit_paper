import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AssessmentSection } from '../../models';

@Component({
  selector: 'app-section-selector',
  standalone: true,
  imports: [CommonModule, MatListModule, MatIconModule, MatProgressBarModule],
  templateUrl: './section-selector.component.html',
  styleUrl: './section-selector.component.scss',
})
export class SectionSelectorComponent {
  @Input() sections: AssessmentSection[] = [];
  @Input() selectedIndex = 0;
  @Output() sectionSelected = new EventEmitter<number>();

  get approvedCount(): number {
    return this.sections.filter(s => s.sectionStatusId === 2).length;
  }

  get progress(): number {
    return this.sections.length > 0 ? (this.approvedCount / this.sections.length) * 100 : 0;
  }

  selectSection(index: number): void {
    this.sectionSelected.emit(index);
  }

  getStatusIcon(statusId: number): string {
    switch (statusId) {
      case 2: return 'check_circle';
      case 3: return 'edit';
      default: return 'radio_button_unchecked';
    }
  }

  getStatusClass(statusId: number): string {
    switch (statusId) {
      case 2: return 'icon-green';
      case 3: return 'icon-progress';
      default: return 'icon-grey';
    }
  }
}
