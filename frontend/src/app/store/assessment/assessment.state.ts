import { AssessmentPhase, ReportSection } from '../../shared/models';

export interface AssessmentState {
  assessmentId: string | null;
  phase: AssessmentPhase;
  headHtml: string;
  sections: ReportSection[];
  selectedSectionIndex: number;
  pendingAiProposals: Record<number, string>;
  modelChoice: string;
  reportName: string;
  promptSet: string;
  loading: boolean;
  error: string | null;
}

export const initialAssessmentState: AssessmentState = {
  assessmentId: null,
  phase: 'idle',
  headHtml: '',
  sections: [],
  selectedSectionIndex: 0,
  pendingAiProposals: {},
  modelChoice: 'gemini-2.5-flash',
  reportName: '',
  promptSet: '',
  loading: false,
  error: null,
};
