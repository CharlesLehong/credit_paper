import { createReducer, on } from '@ngrx/store';
import { initialPromptState } from './prompt.state';
import * as actions from './prompt.actions';

export const promptReducer = createReducer(
  initialPromptState,

  on(actions.loadPromptSetsSuccess, (state, { sets }) => ({
    ...state, promptSets: sets, loading: false,
  })),

  on(actions.selectSet, (state, { id }) => ({
    ...state, activeSet: id, prompts: [], selectedPrompt: null, promptData: null, editedSections: [],
  })),

  on(actions.loadPromptsSuccess, (state, { prompts }) => ({
    ...state, prompts, loading: false,
  })),

  on(actions.selectPrompt, (state, { promptName }) => ({
    ...state, selectedPrompt: promptName, promptData: null, editedSections: [], selectedSectionId: null,
  })),

  on(actions.loadPromptDataSuccess, (state, { prompt }) => {
    const sorted = prompt.sections ? [...prompt.sections].sort((a, b) => a.sortOrder - b.sortOrder) : [];
    return {
      ...state,
      promptData: prompt,
      editedSections: sorted,
      selectedSectionId: sorted.length > 0 ? sorted[0].id : null,
      loading: false,
    };
  }),

  on(actions.updateSection, (state, { sectionId, content }) => ({
    ...state,
    editedSections: state.editedSections.map(s =>
      s.id === sectionId ? { ...s, content } : s
    ),
  })),

  on(actions.selectSection, (state, { sectionId }) => ({
    ...state, selectedSectionId: sectionId,
  })),

  on(actions.savePromptSuccess, (state, { prompt }) => ({
    ...state,
    promptData: prompt,
    editedSections: prompt.sections ? [...prompt.sections].sort((a, b) => a.sortOrder - b.sortOrder) : [],
    loading: false,
  })),

  on(actions.setLoading, (state, { loading }) => ({ ...state, loading })),
  on(actions.setError, (state, { error }) => ({ ...state, error })),
);
