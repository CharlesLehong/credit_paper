import { provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { assessmentReducer } from './assessment/assessment.reducer';
import { promptReducer } from './prompt/prompt.reducer';
import { AssessmentEffects } from './assessment/assessment.effects';
import { PromptEffects } from './prompt/prompt.effects';

export const storeProviders = [
  provideStore({
    assessment: assessmentReducer,
    prompt: promptReducer,
  }),
  provideEffects(AssessmentEffects, PromptEffects),
];
