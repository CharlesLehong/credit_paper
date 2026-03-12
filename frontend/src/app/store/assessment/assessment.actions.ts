import { createAction, props } from '@ngrx/store';
import { AssessmentSection } from '../../shared/models';

// Status management
export const setStatusId = createAction('[Assessment] Set Status ID', props<{ statusId: number }>());
export const setAssessmentId = createAction('[Assessment] Set ID', props<{ id: string }>());

// Sections
export const setSections = createAction('[Assessment] Set Sections', props<{ sections: AssessmentSection[] }>());
export const selectSection = createAction('[Assessment] Select Section', props<{ index: number }>());
export const updateSectionContent = createAction('[Assessment] Update Section Content', props<{ sectionId: string; content: string }>());
export const updateSectionStatus = createAction('[Assessment] Update Section Status', props<{ sectionId: string; sectionStatusId: number }>());
export const approveAllSections = createAction('[Assessment] Approve All');

// AI proposals
export const setAiProposal = createAction('[Assessment] Set AI Proposal', props<{ sectionId: string; content: string }>());
export const clearAiProposal = createAction('[Assessment] Clear AI Proposal', props<{ sectionId: string }>());

// Config
export const setModelChoice = createAction('[Assessment] Set Model', props<{ model: string }>());
export const setReportName = createAction('[Assessment] Set Report Name', props<{ name: string }>());
export const setPromptSet = createAction('[Assessment] Set Prompt Set', props<{ id: string }>());

// Lifecycle
export const reset = createAction('[Assessment] Reset');
export const setLoading = createAction('[Assessment] Set Loading', props<{ loading: boolean }>());
export const setError = createAction('[Assessment] Set Error', props<{ error: string | null }>());

// Effects triggers
export const startAssessment = createAction('[Assessment] Start', props<{ formData: FormData }>());
export const startAssessmentSuccess = createAction('[Assessment] Start Success', props<{ id: string }>());
export const resumeAssessment = createAction('[Assessment] Resume', props<{ id: string }>());
export const resumeAssessmentSuccess = createAction('[Assessment] Resume Success', props<{ id: string; statusId: number; sections: AssessmentSection[] }>());
export const loadSections = createAction('[Assessment] Load Sections', props<{ id: string }>());
export const loadSectionsSuccess = createAction('[Assessment] Load Sections Success', props<{ sections: AssessmentSection[] }>());
export const publishAssessment = createAction('[Assessment] Publish', props<{ id: string }>());
export const publishSuccess = createAction('[Assessment] Publish Success');

// Regeneration
export const regenerateWithAudit = createAction('[Assessment] Regenerate With Audit', props<{ id: string }>());
export const regenerateWithAuditSuccess = createAction('[Assessment] Regenerate With Audit Success');

// Advance to next unapproved section
export const advanceToNextUnapproved = createAction('[Assessment] Advance To Next Unapproved');
