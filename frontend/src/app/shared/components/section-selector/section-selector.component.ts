import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ReportSection } from '../../models';

@Component({
  selector: 'app-section-selector',
  standalone: true,
  imports: [CommonModule, MatListModule, MatIconModule, MatProgressBarModule],
  templateUrl: './section-selector.component.html',
  styleUrl: './section-selector.component.scss',
})
export class SectionSelectorComponent {
  @Input() sections: ReportSection[] = [];
  @Input() selectedIndex = 0;
  @Output() sectionSelected = new EventEmitter<number>();

  get approvedCount(): number {
    return this.sections.filter(s => s.status === 'approved').length;
  }

  get progress(): number {
    return this.sections.length > 0 ? (this.approvedCount / this.sections.length) * 100 : 0;
  }

  selectSection(index: number): void {
    this.sectionSelected.emit(index);
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'approved': return 'check_circle';
      case 'edited': return 'edit';
      default: return 'radio_button_unchecked';
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'approved': return 'icon-green';
      case 'edited': return 'icon-progress';
      default: return 'icon-grey';
    }
  }
}
