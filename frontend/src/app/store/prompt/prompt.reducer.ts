import { createReducer, on } from '@ngrx/store';
import { initialPromptState } from './prompt.state';
import * as actions from './prompt.actions';

export const promptReducer = createReducer(
  initialPromptState,

  on(actions.loadPromptSetsSuccess, (state, { sets }) => ({
    ...state, promptSets: sets, loading: false,
  })),

  on(actions.selectSet, (state, { slug }) => ({
    ...state, activeSet: slug, prompts: [], selectedPrompt: null, promptData: null, editedSections: {},
  })),

  on(actions.loadPromptsSuccess, (state, { prompts }) => ({
    ...state, prompts, loading: false,
  })),

  on(actions.selectPrompt, (state, { promptName }) => ({
    ...state, selectedPrompt: promptName, promptData: null, editedSections: {},
  })),

  on(actions.loadPromptDataSuccess, (state, { prompt }) => ({
    ...state, promptData: prompt, editedSections: prompt.sections ? { ...prompt.sections } : {}, loading: false,
  })),

  on(actions.updateSection, (state, { key, value }) => ({
    ...state, editedSections: { ...state.editedSections, [key]: value },
  })),

  on(actions.selectKey, (state, { key }) => ({
    ...state, selectedKey: key,
  })),

  on(actions.savePromptSuccess, (state, { prompt }) => ({
    ...state, promptData: prompt, editedSections: prompt.sections ? { ...prompt.sections } : {}, loading: false,
  })),

  on(actions.setLoading, (state, { loading }) => ({ ...state, loading })),
  on(actions.setError, (state, { error }) => ({ ...state, error })),
);
