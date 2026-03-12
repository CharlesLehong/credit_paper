import { Component, EventEmitter, Input, Output, OnInit, OnDestroy, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Store } from '@ngrx/store';
import { Observable, Subscription } from 'rxjs';
import { AssessmentSection, AssessmentSectionVersion, SectionChatMessage } from '../../../../shared/models';
import * as assessmentActions from '../../../../store/assessment/assessment.actions';
import * as assessmentSelectors from '../../../../store/assessment/assessment.selectors';
import { ApiService } from '../../../../services/api.service';
import { SectionSelectorComponent } from '../../../../shared/components/section-selector/section-selector.component';
import { SectionEditorComponent } from '../../../../shared/components/section-editor/section-editor.component';
import { AiUpdatePanelComponent } from '../../../../shared/components/ai-update-panel/ai-update-panel.component';
import { ReportPreviewComponent } from '../../../../shared/components/report-preview/report-preview.component';

@Component({
  selector: 'app-review-view',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatButtonModule, MatIconModule,
    SectionSelectorComponent, SectionEditorComponent, AiUpdatePanelComponent, ReportPreviewComponent,
  ],
  templateUrl: './review-view.component.html',
  styleUrl: './review-view.component.scss',
})
export class ReviewViewComponent implements OnInit, OnDestroy {
  @Input() assessmentId = '';
  @Input() readonly = false;
  @Output() finalize = new EventEmitter<string>();
  @Output() regenerate = new EventEmitter<string>();

  sections$: Observable<AssessmentSection[]>;
  selectedIndex$: Observable<number>;
  selectedSection$: Observable<AssessmentSection | null>;
  currentAiProposal$: Observable<string | null>;
  allApproved$: Observable<boolean>;

  aiLoading = false;
  showVersions = false;
  showAudit = false;
  auditHtml: string | null = null;
  auditLoading = false;
  showComparison = false;
  comparisonHtml: string | null = null;
  comparisonLoading = false;
  comparisonFilename: string | null = null;
  versions: AssessmentSectionVersion[] = [];
  chatMessages: SectionChatMessage[] = [];
  private currentSectionId = '';
  private sectionSub!: Subscription;

  constructor(private store: Store, private api: ApiService, private elRef: ElementRef) {
    this.sections$ = this.store.select(assessmentSelectors.selectSections);
    this.selectedIndex$ = this.store.select(assessmentSelectors.selectSelectedSectionIndex);
    this.selectedSection$ = this.store.select(assessmentSelectors.selectSelectedSection);
    this.currentAiProposal$ = this.store.select(assessmentSelectors.selectCurrentAiProposal);
    this.allApproved$ = this.store.select(assessmentSelectors.selectAllApproved);
  }

  ngOnInit(): void {
    this.sectionSub = this.selectedSection$.subscribe(section => {
      if (section && section.id !== this.currentSectionId) {
        this.currentSectionId = section.id;
        this.loadChat(section.id);
        if (this.showVersions) {
          this.loadVersions(section.id);
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.sectionSub?.unsubscribe();
  }

  toggleVersions(): void {
    this.showVersions = !this.showVersions;
    if (this.showVersions && this.currentSectionId) {
      this.loadVersions(this.currentSectionId);
    }
  }

  toggleComparison(): void {
    this.showComparison = !this.showComparison;
    if (this.showComparison) {
      this.showAudit = false;
      if (this.comparisonHtml === null) {
        this.comparisonLoading = true;
        this.api.getAssessmentComparison(this.assessmentId).subscribe({
          next: (comparison) => {
            this.comparisonHtml = comparison.content;
            this.comparisonFilename = comparison.humanReportFilename;
            this.comparisonLoading = false;
          },
          error: () => {
            this.comparisonHtml = '';
            this.comparisonLoading = false;
          },
        });
      }
    }
  }

  onCompareUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('human_report', file);

    this.comparisonLoading = true;
    this.api.compareWithHumanReport(this.assessmentId, formData).subscribe({
      next: (comparison) => {
        this.comparisonHtml = comparison.content;
        this.comparisonFilename = comparison.humanReportFilename;
        this.comparisonLoading = false;
      },
      error: () => {
        this.comparisonLoading = false;
      },
    });

    // Reset file input so same file can be re-uploaded
    input.value = '';
  }

  toggleAudit(): void {
    this.showAudit = !this.showAudit;
    if (this.showAudit) {
      this.showComparison = false;
    }
    if (this.showAudit && this.auditHtml === null) {
      this.auditLoading = true;
      this.api.getAssessmentAudit(this.assessmentId).subscribe({
        next: (audit) => {
          this.auditHtml = audit.content;
          this.auditLoading = false;
        },
        error: () => {
          this.auditHtml = '';
          this.auditLoading = false;
        },
      });
    }
  }

  private loadChat(sectionId: string): void {
    this.api.getSectionChat(this.assessmentId, sectionId).subscribe({
      next: ({ messages }) => this.chatMessages = messages,
      error: () => this.chatMessages = [],
    });
  }

  private loadVersions(sectionId: string): void {
    this.api.getSectionVersions(this.assessmentId, sectionId).subscribe({
      next: ({ versions }) => this.versions = versions,
      error: () => this.versions = [],
    });
  }

  onSelectSection(index: number): void {
    this.store.dispatch(assessmentActions.selectSection({ index }));
  }

  onSelectSubsection(event: { index: number; anchorId: string }): void {
    this.store.dispatch(assessmentActions.selectSection({ index: event.index }));
    // Wait for section content to render, then scroll to the subsection heading
    setTimeout(() => {
      const preview = this.elRef.nativeElement.querySelector('.preview') as HTMLElement;
      if (!preview) return;
      // Try finding by id first, then by slugified text match
      let target = preview.querySelector(`#${CSS.escape(event.anchorId)}`) as HTMLElement;
      if (!target) {
        // Search headings by matching slugified text content
        const headings = preview.querySelectorAll('h3, h4, h5');
        for (const h of Array.from(headings)) {
          const slug = h.textContent?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || '';
          if (slug === event.anchorId) {
            target = h as HTMLElement;
            break;
          }
        }
      }
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  }

  onSave(sectionId: string, content: string): void {
    this.api.updateSection(this.assessmentId, sectionId, content).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionContent({ sectionId, content: section.content }));
      this.store.dispatch(assessmentActions.updateSectionStatus({ sectionId, sectionStatusId: section.sectionStatusId }));
      if (this.showVersions) {
        this.loadVersions(sectionId);
      }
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
      this.chatMessages = [];
      if (this.showVersions) {
        this.loadVersions(sectionId);
      }
    });
  }

  restoreVersion(sectionId: string, versionId: string): void {
    this.api.activateVersion(this.assessmentId, sectionId, versionId).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionContent({ sectionId, content: section.content }));
      if (this.showVersions) {
        this.loadVersions(sectionId);
      }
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
      next: ({ proposedContent, messages }) => {
        this.store.dispatch(assessmentActions.setAiProposal({ sectionId, content: proposedContent }));
        if (messages) {
          this.chatMessages = messages;
        }
        this.aiLoading = false;
      },
      error: () => { this.aiLoading = false; },
    });
  }

  onAcceptAi(sectionId: string): void {
    this.api.acceptAiProposal(this.assessmentId, sectionId).subscribe(section => {
      this.store.dispatch(assessmentActions.updateSectionContent({ sectionId, content: section.content }));
      this.store.dispatch(assessmentActions.clearAiProposal({ sectionId }));
      this.loadChat(sectionId);
      if (this.showVersions) {
        this.loadVersions(sectionId);
      }
    });
  }

  onRejectAi(sectionId: string): void {
    this.store.dispatch(assessmentActions.clearAiProposal({ sectionId }));
    this.loadChat(sectionId);
  }

  approveAll(): void {
    this.api.approveAllSections(this.assessmentId).subscribe(() => {
      this.store.dispatch(assessmentActions.approveAllSections());
    });
  }

  onFinalize(): void {
    this.finalize.emit(this.assessmentId);
  }

  onRegenerateWithAudit(): void {
    this.regenerate.emit(this.assessmentId);
  }

  versionTypeLabel(typeId: number): string {
    switch (typeId) {
      case 1: return 'Initial';
      case 2: return 'Edit';
      case 3: return 'AI Proposal';
      case 4: return 'Regenerated';
      default: return 'Edit';
    }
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
