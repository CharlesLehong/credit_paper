import { PromptSet, Prompt, PromptSection } from '../../shared/models';

export interface PromptState {
  promptSets: PromptSet[];
  activeSet: string | null;
  prompts: Prompt[];
  selectedPrompt: string | null;
  promptData: Prompt | null;
  editedSections: PromptSection[];
  selectedSectionId: string | null;
  loading: boolean;
  error: string | null;
}

export const initialPromptState: PromptState = {
  promptSets: [],
  activeSet: null,
  prompts: [],
  selectedPrompt: null,
  promptData: null,
  editedSections: [],
  selectedSectionId: null,
  loading: false,
  error: null,
};
