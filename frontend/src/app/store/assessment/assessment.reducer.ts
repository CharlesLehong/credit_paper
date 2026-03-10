import { createReducer, on } from '@ngrx/store';
import { initialAssessmentState } from './assessment.state';
import * as actions from './assessment.actions';

export const assessmentReducer = createReducer(
  initialAssessmentState,

  on(actions.setPhase, (state, { phase }) => ({ ...state, phase })),
  on(actions.setAssessmentId, (state, { id }) => ({ ...state, assessmentId: id })),

  on(actions.setSections, (state, { headHtml, sections }) => ({
    ...state, headHtml, sections,
  })),

  on(actions.selectSection, (state, { index }) => ({
    ...state, selectedSectionIndex: index,
  })),

  on(actions.updateSectionHtml, (state, { index, html }) => ({
    ...state,
    sections: state.sections.map(s =>
      s.index === index ? { ...s, html, status: 'edited' as const } : s
    ),
  })),

  on(actions.updateSectionStatus, (state, { index, status }) => ({
    ...state,
    sections: state.sections.map(s =>
      s.index === index ? { ...s, status } : s
    ),
  })),

  on(actions.approveAllSections, (state) => ({
    ...state,
    sections: state.sections.map(s => ({ ...s, status: 'approved' as const })),
  })),

  on(actions.setAiProposal, (state, { index, html }) => ({
    ...state,
    pendingAiProposals: { ...state.pendingAiProposals, [index]: html },
  })),

  on(actions.clearAiProposal, (state, { index }) => {
    const proposals = { ...state.pendingAiProposals };
    delete proposals[index];
    return { ...state, pendingAiProposals: proposals };
  }),

  on(actions.setModelChoice, (state, { model }) => ({ ...state, modelChoice: model })),
  on(actions.setReportName, (state, { name }) => ({ ...state, reportName: name })),
  on(actions.setPromptSet, (state, { slug }) => ({ ...state, promptSet: slug })),

  on(actions.setLoading, (state, { loading }) => ({ ...state, loading })),
  on(actions.setError, (state, { error }) => ({ ...state, error })),

  on(actions.startAssessmentSuccess, (state, { id }) => ({
    ...state, assessmentId: id, phase: 'generating' as const, loading: false,
  })),

  on(actions.loadSectionsSuccess, (state, { headHtml, sections }) => ({
    ...state, headHtml, sections, phase: 'review' as const, loading: false,
  })),

  on(actions.finalizeSuccess, (state) => ({
    ...state, phase: 'complete' as const, loading: false,
  })),

  on(actions.advanceToNextUnapproved, (state) => {
    const nextIdx = state.sections.findIndex(
      (s, i) => i > state.selectedSectionIndex && s.status !== 'approved'
    );
    const fallbackIdx = state.sections.findIndex(s => s.status !== 'approved');
    return {
      ...state,
      selectedSectionIndex: nextIdx >= 0 ? nextIdx : (fallbackIdx >= 0 ? fallbackIdx : state.selectedSectionIndex),
    };
  }),

  on(actions.reset, () => initialAssessmentState),
);
