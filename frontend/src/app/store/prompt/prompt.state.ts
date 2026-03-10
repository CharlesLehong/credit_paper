import { PromptSet, Prompt } from '../../shared/models';

export interface PromptState {
  promptSets: PromptSet[];
  activeSet: string | null;
  prompts: Prompt[];
  selectedPrompt: string | null;
  promptData: Prompt | null;
  editedSections: Record<string, string>;
  selectedKey: string | null;
  loading: boolean;
  error: string | null;
}

export const initialPromptState: PromptState = {
  promptSets: [],
  activeSet: null,
  prompts: [],
  selectedPrompt: null,
  promptData: null,
  editedSections: {},
  selectedKey: null,
  loading: false,
  error: null,
};
