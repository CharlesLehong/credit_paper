import { createReducer, on } from '@ngrx/store';
import { initialPromptState } from './prompt.state';
import * as actions from './prompt.actions';

export const promptReducer = createReducer(
  initialPromptState,

  // ── Prompt Sets ──
  on(actions.loadPromptSetsSuccess, (state, { sets }) => ({
    ...state, promptSets: sets, loading: false,
  })),

  on(actions.selectSet, (state, { id }) => ({
    ...state, activeSet: id, prompts: [], selectedPrompt: null, promptData: null, editedSections: [], selectedSectionId: null,
  })),

  on(actions.createPromptSetSuccess, (state, { set }) => ({
    ...state, promptSets: [set, ...state.promptSets],
  })),

  on(actions.clonePromptSetSuccess, (state, { set }) => ({
    ...state, promptSets: [set, ...state.promptSets],
  })),

  on(actions.setDefaultPromptSetSuccess, (state, { id }) => ({
    ...state,
    promptSets: state.promptSets.map(s => ({ ...s, isDefault: s.id === id })),
  })),

  on(actions.deletePromptSetSuccess, (state, { id }) => ({
    ...state,
    promptSets: state.promptSets.filter(s => s.id !== id),
    activeSet: state.activeSet === id ? null : state.activeSet,
    prompts: state.activeSet === id ? [] : state.prompts,
    selectedPrompt: state.activeSet === id ? null : state.selectedPrompt,
    promptData: state.activeSet === id ? null : state.promptData,
    editedSections: state.activeSet === id ? [] : state.editedSections,
  })),

  // ── Prompts ──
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

  on(actions.deletePromptSuccess, (state, { promptName }) => ({
    ...state,
    prompts: state.prompts.filter(p => p.promptName !== promptName),
    selectedPrompt: state.selectedPrompt === promptName ? null : state.selectedPrompt,
    promptData: state.selectedPrompt === promptName ? null : state.promptData,
    editedSections: state.selectedPrompt === promptName ? [] : state.editedSections,
  })),

  // ── Sections ──
  on(actions.updateSection, (state, { sectionId, content }) => ({
    ...state,
    editedSections: state.editedSections.map(s =>
      s.id === sectionId ? { ...s, content } : s
    ),
  })),

  on(actions.updateSectionTitle, (state, { sectionId, title }) => ({
    ...state,
    editedSections: state.editedSections.map(s =>
      s.id === sectionId ? { ...s, title } : s
    ),
  })),

  on(actions.updateSectionDescription, (state, { sectionId, description }) => ({
    ...state,
    editedSections: state.editedSections.map(s =>
      s.id === sectionId ? { ...s, description } : s
    ),
  })),

  on(actions.selectSection, (state, { sectionId }) => ({
    ...state, selectedSectionId: sectionId,
  })),

  on(actions.addSection, (state, { title }) => {
    const maxOrder = state.editedSections.reduce((max, s) => Math.max(max, s.sortOrder), 0);
    const tempId = `new-${Date.now()}`;
    const newSection = {
      id: tempId,
      promptId: state.promptData?.id || '',
      title,
      description: null,
      content: '',
      sortOrder: maxOrder + 1,
      createdBy: '',
      createdAt: '',
      updatedAt: '',
    };
    return {
      ...state,
      editedSections: [...state.editedSections, newSection],
      selectedSectionId: tempId,
    };
  }),

  on(actions.removeSection, (state, { sectionId }) => {
    const remaining = state.editedSections.filter(s => s.id !== sectionId);
    return {
      ...state,
      editedSections: remaining,
      selectedSectionId: state.selectedSectionId === sectionId
        ? (remaining.length > 0 ? remaining[0].id : null)
        : state.selectedSectionId,
    };
  }),

  // ── Save ──
  on(actions.savePromptSuccess, (state, { prompt }) => ({
    ...state,
    promptData: prompt,
    editedSections: prompt.sections ? [...prompt.sections].sort((a, b) => a.sortOrder - b.sortOrder) : [],
    loading: false,
  })),

  on(actions.setLoading, (state, { loading }) => ({ ...state, loading })),
  on(actions.setError, (state, { error }) => ({ ...state, error })),
);
