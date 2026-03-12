import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AssessmentSection } from '../../models';

export interface Subsection {
  title: string;
  anchorId: string;
}

@Component({
  selector: 'app-section-selector',
  standalone: true,
  imports: [CommonModule, MatListModule, MatIconModule, MatProgressBarModule],
  templateUrl: './section-selector.component.html',
  styleUrl: './section-selector.component.scss',
})
export class SectionSelectorComponent implements OnChanges {
  @Input() sections: AssessmentSection[] = [];
  @Input() selectedIndex = 0;
  @Output() sectionSelected = new EventEmitter<number>();
  @Output() subsectionSelected = new EventEmitter<{ index: number; anchorId: string }>();

  subsectionsMap: Map<number, Subsection[]> = new Map();
  expandedIndex: number | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['sections']) {
      this.subsectionsMap = new Map();
      this.sections.forEach((section, i) => {
        const subs = this.parseSubsections(section.content);
        if (subs.length > 0) {
          this.subsectionsMap.set(i, subs);
        }
      });
    }
  }

  get approvedCount(): number {
    return this.sections.filter(s => s.sectionStatusId === 2).length;
  }

  get progress(): number {
    return this.sections.length > 0 ? (this.approvedCount / this.sections.length) * 100 : 0;
  }

  selectSection(index: number): void {
    this.sectionSelected.emit(index);
    this.expandedIndex = this.expandedIndex === index ? null : index;
  }

  selectSubsection(sectionIndex: number, anchorId: string): void {
    this.sectionSelected.emit(sectionIndex);
    this.subsectionSelected.emit({ index: sectionIndex, anchorId });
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

  private parseSubsections(html: string): Subsection[] {
    const subs: Subsection[] = [];
    // Match h3, h4, h5 tags — these are subsection headings within a section
    const regex = /<h[3-5][^>]*(?:\s+id="([^"]*)")?[^>]*>([\s\S]*?)<\/h[3-5]>/gi;
    let match;
    while ((match = regex.exec(html)) !== null) {
      const text = match[2].replace(/<[^>]+>/g, '').trim();
      if (!text) continue;
      const anchorId = match[1] || this.slugify(text);
      subs.push({ title: text, anchorId });
    }
    return subs;
  }

  private slugify(text: string): string {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
}
