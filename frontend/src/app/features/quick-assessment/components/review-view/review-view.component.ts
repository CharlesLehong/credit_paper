import { Component, EventEmitter, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { ReportSection } from '../../../../shared/models';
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

  sections$: Observable<ReportSection[]>;
  selectedIndex$: Observable<number>;
  selectedSection$: Observable<ReportSection | null>;
  currentAiProposal$: Observable<string | null>;
  allApproved$: Observable<boolean>;
  headHtml$: Observable<string>;

  aiLoading = false;

  constructor(private store: Store, private api: ApiService) {
    this.sections$ = this.store.select(assessmentSelectors.selectSections);
    this.selectedIndex$ = this.store.select(assessmentSelectors.selectSelectedSectionIndex);
    this.selectedSection$ = this.store.select(assessmentSelectors.selectSelectedSection);
    this.currentAiProposal$ = this.store.select(assessmentSelectors.selectCurrentAiProposal);
    this.allApproved$ = this.store.select(assessmentSelectors.selectAllApproved);
    this.headHtml$ = this.store.select(assessmentSelectors.selectHeadHtml);
  }

  ngOnInit(): void {}

  onSelectSection(index: number): void {
    this.store.dispatch(assessmentActions.selectSection({ index }));
  }

  onSave(index: number, html: string): void {
    this.api.updateSection(this.assessmentId, index, html).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionHtml({ index, html: section.html }));
      this.store.dispatch(assessmentActions.updateSectionStatus({ index, status: section.status }));
    });
  }

  onApprove(index: number): void {
    this.api.approveSection(this.assessmentId, index).subscribe(() => {
      this.store.dispatch(assessmentActions.updateSectionStatus({ index, status: 'approved' }));
      this.store.dispatch(assessmentActions.advanceToNextUnapproved());
    });
  }

  onReset(index: number): void {
    this.api.resetSection(this.assessmentId, index).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionHtml({ index, html: section.html }));
      this.store.dispatch(assessmentActions.updateSectionStatus({ index, status: 'pending' }));
    });
  }

  onAiUpdate(index: number, data: { instruction: string; files: File[] }): void {
    const formData = new FormData();
    formData.append('instruction', data.instruction);
    for (const file of data.files) {
      formData.append('evidence_files', file);
    }

    this.aiLoading = true;
    this.api.aiUpdateSection(this.assessmentId, index, formData).subscribe({
      next: ({ proposedHtml }) => {
        this.store.dispatch(assessmentActions.setAiProposal({ index, html: proposedHtml }));
        this.aiLoading = false;
      },
      error: () => { this.aiLoading = false; },
    });
  }

  onAcceptAi(index: number): void {
    this.api.acceptAiProposal(this.assessmentId, index).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionHtml({ index, html: section.html }));
      this.store.dispatch(assessmentActions.clearAiProposal({ index }));
    });
  }

  onRejectAi(index: number): void {
    this.store.dispatch(assessmentActions.clearAiProposal({ index }));
  }

  approveAll(): void {
    this.api.approveAllSections(this.assessmentId).subscribe(() => {
      this.store.dispatch(assessmentActions.approveAllSections());
    });
  }

  onFinalize(): void {
    this.finalize.emit(this.assessmentId);
  }
}
