import { createReducer, on } from '@ngrx/store';
import { initialAssessmentState } from './assessment.state';
import * as actions from './assessment.actions';

export const assessmentReducer = createReducer(
  initialAssessmentState,

  on(actions.setStatusId, (state, { statusId }) => ({ ...state, statusId })),
  on(actions.setAssessmentId, (state, { id }) => ({ ...state, assessmentId: id })),

  on(actions.setSections, (state, { sections }) => ({
    ...state, sections,
  })),

  on(actions.selectSection, (state, { index }) => ({
    ...state, selectedSectionIndex: index,
  })),

  on(actions.updateSectionContent, (state, { sectionId, content }) => ({
    ...state,
    sections: state.sections.map(s =>
      s.id === sectionId ? { ...s, content, sectionStatusId: 3 } : s
    ),
  })),

  on(actions.updateSectionStatus, (state, { sectionId, sectionStatusId }) => ({
    ...state,
    sections: state.sections.map(s =>
      s.id === sectionId ? { ...s, sectionStatusId } : s
    ),
  })),

  on(actions.approveAllSections, (state) => ({
    ...state,
    sections: state.sections.map(s => ({ ...s, sectionStatusId: 2 })),
  })),

  on(actions.setAiProposal, (state, { sectionId, content }) => ({
    ...state,
    pendingAiProposals: { ...state.pendingAiProposals, [sectionId]: content },
  })),

  on(actions.clearAiProposal, (state, { sectionId }) => {
    const proposals = { ...state.pendingAiProposals };
    delete proposals[sectionId];
    return { ...state, pendingAiProposals: proposals };
  }),

  on(actions.setModelChoice, (state, { model }) => ({ ...state, modelChoice: model })),
  on(actions.setReportName, (state, { name }) => ({ ...state, reportName: name })),
  on(actions.setPromptSet, (state, { id }) => ({ ...state, promptSet: id })),

  on(actions.setLoading, (state, { loading }) => ({ ...state, loading })),
  on(actions.setError, (state, { error }) => ({ ...state, error })),

  on(actions.startAssessmentSuccess, (state, { id }) => ({
    ...state, assessmentId: id, statusId: 2, loading: false,
  })),

  on(actions.resumeAssessmentSuccess, (state, { id, statusId, sections }) => ({
    ...state, assessmentId: id, statusId, sections, loading: false,
  })),

  on(actions.loadSectionsSuccess, (state, { sections }) => ({
    ...state, sections, statusId: 2, loading: false,
  })),

  on(actions.publishSuccess, (state) => ({
    ...state, statusId: 5, loading: false,
  })),

  on(actions.regenerateWithAuditSuccess, (state) => ({
    ...state, sections: [], pendingAiProposals: {},
  })),

  on(actions.advanceToNextUnapproved, (state) => {
    const nextIdx = state.sections.findIndex(
      (s, i) => i > state.selectedSectionIndex && s.sectionStatusId !== 2
    );
    const fallbackIdx = state.sections.findIndex(s => s.sectionStatusId !== 2);
    return {
      ...state,
      selectedSectionIndex: nextIdx >= 0 ? nextIdx : (fallbackIdx >= 0 ? fallbackIdx : state.selectedSectionIndex),
    };
  }),

  on(actions.reset, () => initialAssessmentState),
);
