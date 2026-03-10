import { createFeatureSelector, createSelector } from '@ngrx/store';
import { AssessmentState } from './assessment.state';

export const selectAssessmentState = createFeatureSelector<AssessmentState>('assessment');

export const selectStatusId = createSelector(selectAssessmentState, s => s.statusId);
export const selectAssessmentId = createSelector(selectAssessmentState, s => s.assessmentId);
export const selectSections = createSelector(selectAssessmentState, s => s.sections);
export const selectSelectedSectionIndex = createSelector(selectAssessmentState, s => s.selectedSectionIndex);
export const selectSelectedSection = createSelector(
  selectSections,
  selectSelectedSectionIndex,
  (sections, index) => sections[index] || null
);
export const selectPendingAiProposals = createSelector(selectAssessmentState, s => s.pendingAiProposals);
export const selectCurrentAiProposal = createSelector(
  selectPendingAiProposals,
  selectSelectedSection,
  (proposals, section) => section ? (proposals[section.id] || null) : null
);
export const selectLoading = createSelector(selectAssessmentState, s => s.loading);
export const selectError = createSelector(selectAssessmentState, s => s.error);
export const selectModelChoice = createSelector(selectAssessmentState, s => s.modelChoice);
export const selectPromptSet = createSelector(selectAssessmentState, s => s.promptSet);
export const selectApprovedCount = createSelector(
  selectSections,
  sections => sections.filter(s => s.sectionStatusId === 2).length
);
export const selectAllApproved = createSelector(
  selectSections,
  selectApprovedCount,
  (sections, approved) => sections.length > 0 && approved === sections.length
);
