import { AssessmentSection } from '../../shared/models';

export interface AssessmentState {
  assessmentId: string | null;
  statusId: number;
  sections: AssessmentSection[];
  selectedSectionIndex: number;
  pendingAiProposals: Record<string, string>; // keyed by section UUID
  modelChoice: string;
  reportName: string;
  promptSet: string;
  loading: boolean;
  error: string | null;
}

export const initialAssessmentState: AssessmentState = {
  assessmentId: null,
  statusId: 0,
  sections: [],
  selectedSectionIndex: 0,
  pendingAiProposals: {},
  modelChoice: 'gemini-2.5-flash',
  reportName: '',
  promptSet: '',
  loading: false,
  error: null,
};
