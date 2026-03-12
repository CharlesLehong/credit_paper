import { createAction, props } from '@ngrx/store';
import { PromptSet, Prompt, PromptSection } from '../../shared/models';

// ── Prompt Sets ──
export const loadPromptSets = createAction('[Prompt] Load Sets');
export const loadPromptSetsSuccess = createAction('[Prompt] Load Sets Success', props<{ sets: PromptSet[] }>());
export const selectSet = createAction('[Prompt] Select Set', props<{ id: string }>());

export const createPromptSet = createAction('[Prompt] Create Set', props<{ name: string; description?: string }>());
export const createPromptSetSuccess = createAction('[Prompt] Create Set Success', props<{ set: PromptSet }>());

export const clonePromptSet = createAction('[Prompt] Clone Set', props<{ id: string; name: string }>());
export const clonePromptSetSuccess = createAction('[Prompt] Clone Set Success', props<{ set: PromptSet }>());

export const setDefaultPromptSet = createAction('[Prompt] Set Default', props<{ id: string }>());
export const setDefaultPromptSetSuccess = createAction('[Prompt] Set Default Success', props<{ id: string }>());

export const deletePromptSet = createAction('[Prompt] Delete Set', props<{ id: string }>());
export const deletePromptSetSuccess = createAction('[Prompt] Delete Set Success', props<{ id: string }>());

// ── Prompts ──
export const loadPrompts = createAction('[Prompt] Load Prompts', props<{ promptSetId: string }>());
export const loadPromptsSuccess = createAction('[Prompt] Load Prompts Success', props<{ prompts: Prompt[] }>());

export const selectPrompt = createAction('[Prompt] Select Prompt', props<{ promptId: string }>());
export const loadPromptData = createAction('[Prompt] Load Prompt Data', props<{ promptId: string }>());
export const loadPromptDataSuccess = createAction('[Prompt] Load Prompt Data Success', props<{ prompt: Prompt }>());

export const createPrompt = createAction('[Prompt] Create Prompt', props<{ promptSetId: string; promptName: string; sections: { title: string; description?: string | null; content: string; sortOrder: number }[]; promptTypeId?: number }>());

export const deletePrompt = createAction('[Prompt] Delete Prompt', props<{ promptId: string }>());
export const deletePromptSuccess = createAction('[Prompt] Delete Prompt Success', props<{ promptId: string }>());

// ── Sections ──
export const updateSection = createAction('[Prompt] Update Section', props<{ sectionId: string; content: string }>());
export const updateSectionTitle = createAction('[Prompt] Update Section Title', props<{ sectionId: string; title: string }>());
export const updateSectionDescription = createAction('[Prompt] Update Section Description', props<{ sectionId: string; description: string }>());
export const selectSection = createAction('[Prompt] Select Section', props<{ sectionId: string }>());
export const addSection = createAction('[Prompt] Add Section', props<{ title: string }>());
export const removeSection = createAction('[Prompt] Remove Section', props<{ sectionId: string }>());

// ── Save ──
export const savePrompt = createAction('[Prompt] Save', props<{ promptId: string; sections: { title: string; description?: string | null; content: string; sortOrder: number }[]; promptTypeId?: number }>());
export const savePromptSuccess = createAction('[Prompt] Save Success', props<{ prompt: Prompt }>());

// ── General ──
export const setError = createAction('[Prompt] Set Error', props<{ error: string | null }>());
export const setLoading = createAction('[Prompt] Set Loading', props<{ loading: boolean }>());
