import { createAction, props } from '@ngrx/store';
import { PromptSet, Prompt, PromptSection } from '../../shared/models';

export const loadPromptSets = createAction('[Prompt] Load Sets');
export const loadPromptSetsSuccess = createAction('[Prompt] Load Sets Success', props<{ sets: PromptSet[] }>());
export const selectSet = createAction('[Prompt] Select Set', props<{ id: string }>());

export const loadPrompts = createAction('[Prompt] Load Prompts', props<{ promptSetId: string }>());
export const loadPromptsSuccess = createAction('[Prompt] Load Prompts Success', props<{ prompts: Prompt[] }>());

export const selectPrompt = createAction('[Prompt] Select Prompt', props<{ promptName: string }>());
export const loadPromptData = createAction('[Prompt] Load Prompt Data', props<{ promptSetId: string; promptName: string }>());
export const loadPromptDataSuccess = createAction('[Prompt] Load Prompt Data Success', props<{ prompt: Prompt }>());

export const updateSection = createAction('[Prompt] Update Section', props<{ sectionId: string; content: string }>());
export const selectSection = createAction('[Prompt] Select Section', props<{ sectionId: string }>());

export const savePrompt = createAction('[Prompt] Save', props<{ promptSetId: string; promptName: string; sections: { title: string; description?: string | null; content: string; sort_order: number }[] }>());
export const savePromptSuccess = createAction('[Prompt] Save Success', props<{ prompt: Prompt }>());

export const setError = createAction('[Prompt] Set Error', props<{ error: string | null }>());
export const setLoading = createAction('[Prompt] Set Loading', props<{ loading: boolean }>());
