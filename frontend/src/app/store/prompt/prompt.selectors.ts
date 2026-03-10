import { createFeatureSelector, createSelector } from '@ngrx/store';
import { PromptState } from './prompt.state';

export const selectPromptState = createFeatureSelector<PromptState>('prompt');

export const selectPromptSets = createSelector(selectPromptState, s => s.promptSets);
export const selectActiveSet = createSelector(selectPromptState, s => s.activeSet);
export const selectPrompts = createSelector(selectPromptState, s => s.prompts);
export const selectSelectedPromptName = createSelector(selectPromptState, s => s.selectedPrompt);
export const selectPromptData = createSelector(selectPromptState, s => s.promptData);
export const selectEditedSections = createSelector(selectPromptState, s => s.editedSections);
export const selectSelectedSectionId = createSelector(selectPromptState, s => s.selectedSectionId);
export const selectPromptLoading = createSelector(selectPromptState, s => s.loading);
export const selectPromptError = createSelector(selectPromptState, s => s.error);
