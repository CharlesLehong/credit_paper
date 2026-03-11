import { Component, EventEmitter, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { AssessmentSection } from '../../../../shared/models';
import * as assessmentActions from '../../../../store/assessment/assessment.actions';
import * as assessmentSelectors from '../../../../store/assessment/assessment.selectors';
import { ApiService } from '../../../../services/api.service';
import { SectionSelectorComponent } from '../../../../shared/components/section-selector/section-selector.component';
import { SectionEditorComponent } from '../../../../shared/components/section-editor/section-editor.component';
import { AiUpdatePanelComponent } from '../../../../shared/components/ai-update-panel/ai-update-panel.component';

@Component({
  selector: 'app-review-view',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatButtonModule, MatIconModule,
    SectionSelectorComponent, SectionEditorComponent, AiUpdatePanelComponent,
  ],
  templateUrl: './review-view.component.html',
  styleUrl: './review-view.component.scss',
})
export class ReviewViewComponent implements OnInit {
  @Input() assessmentId = '';
  @Output() finalize = new EventEmitter<string>();

  sections$: Observable<AssessmentSection[]>;
  selectedIndex$: Observable<number>;
  selectedSection$: Observable<AssessmentSection | null>;
  currentAiProposal$: Observable<string | null>;
  allApproved$: Observable<boolean>;

  aiLoading = false;
  showVersions = false;

  constructor(private store: Store, private api: ApiService) {
    this.sections$ = this.store.select(assessmentSelectors.selectSections);
    this.selectedIndex$ = this.store.select(assessmentSelectors.selectSelectedSectionIndex);
    this.selectedSection$ = this.store.select(assessmentSelectors.selectSelectedSection);
    this.currentAiProposal$ = this.store.select(assessmentSelectors.selectCurrentAiProposal);
    this.allApproved$ = this.store.select(assessmentSelectors.selectAllApproved);
  }

  ngOnInit(): void {}

  onSelectSection(index: number): void {
    this.store.dispatch(assessmentActions.selectSection({ index }));
  }

  onSave(sectionId: string, content: string): void {
    this.api.updateSection(this.assessmentId, sectionId, content).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionContent({ sectionId, content: section.content }));
      this.store.dispatch(assessmentActions.updateSectionStatus({ sectionId, sectionStatusId: section.sectionStatusId }));
    });
  }

  onApprove(sectionId: string): void {
    this.api.approveSection(this.assessmentId, sectionId).subscribe(() => {
      this.store.dispatch(assessmentActions.updateSectionStatus({ sectionId, sectionStatusId: 2 }));
      this.store.dispatch(assessmentActions.advanceToNextUnapproved());
    });
  }

  onReset(sectionId: string): void {
    this.api.resetSection(this.assessmentId, sectionId).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionContent({ sectionId, content: section.content }));
      this.store.dispatch(assessmentActions.updateSectionStatus({ sectionId, sectionStatusId: 1 }));
    });
  }

  onAiUpdate(sectionId: string, data: { instruction: string; files: File[] }): void {
    const formData = new FormData();
    formData.append('instruction', data.instruction);
    for (const file of data.files) {
      formData.append('evidence_files', file);
    }

    this.aiLoading = true;
    this.api.aiUpdateSection(this.assessmentId, sectionId, formData).subscribe({
      next: ({ proposedContent }) => {
        this.store.dispatch(assessmentActions.setAiProposal({ sectionId, content: proposedContent }));
        this.aiLoading = false;
      },
      error: () => { this.aiLoading = false; },
    });
  }

  onAcceptAi(sectionId: string): void {
    this.api.acceptAiProposal(this.assessmentId, sectionId).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionContent({ sectionId, content: section.content }));
      this.store.dispatch(assessmentActions.clearAiProposal({ sectionId }));
    });
  }

  onRejectAi(sectionId: string): void {
    this.store.dispatch(assessmentActions.clearAiProposal({ sectionId }));
  }

  approveAll(): void {
    this.api.approveAllSections(this.assessmentId).subscribe(() => {
      this.store.dispatch(assessmentActions.approveAllSections());
    });
  }

  onFinalize(): void {
    this.finalize.emit(this.assessmentId);
  }

  onAiEditMode(sectionId: string): void {
    // scroll to AI panel or toggle AI mode
  }

  startEditing(sectionId: string): void {
    // The section-editor handles this internally already
  }

  sectionStatusLabel(statusId: number): string {
    switch (statusId) {
      case 1: return 'pending';
      case 2: return 'approved';
      case 3: return 'edited';
      default: return 'pending';
    }
  }
}
