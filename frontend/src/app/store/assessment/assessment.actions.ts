import { createAction, props } from '@ngrx/store';
import { AssessmentPhase, ReportSection } from '../../shared/models';

// Phase management
export const setPhase = createAction('[Assessment] Set Phase', props<{ phase: AssessmentPhase }>());
export const setAssessmentId = createAction('[Assessment] Set ID', props<{ id: string }>());

// Sections
export const setSections = createAction('[Assessment] Set Sections', props<{ headHtml: string; sections: ReportSection[] }>());
export const selectSection = createAction('[Assessment] Select Section', props<{ index: number }>());
export const updateSectionHtml = createAction('[Assessment] Update Section HTML', props<{ index: number; html: string }>());
export const updateSectionStatus = createAction('[Assessment] Update Section Status', props<{ index: number; status: 'pending' | 'approved' | 'edited' }>());
export const approveAllSections = createAction('[Assessment] Approve All');

// AI proposals
export const setAiProposal = createAction('[Assessment] Set AI Proposal', props<{ index: number; html: string }>());
export const clearAiProposal = createAction('[Assessment] Clear AI Proposal', props<{ index: number }>());

// Config
export const setModelChoice = createAction('[Assessment] Set Model', props<{ model: string }>());
export const setReportName = createAction('[Assessment] Set Report Name', props<{ name: string }>());
export const setPromptSet = createAction('[Assessment] Set Prompt Set', props<{ slug: string }>());

// Lifecycle
export const reset = createAction('[Assessment] Reset');
export const setLoading = createAction('[Assessment] Set Loading', props<{ loading: boolean }>());
export const setError = createAction('[Assessment] Set Error', props<{ error: string | null }>());

// Effects triggers
export const startAssessment = createAction('[Assessment] Start', props<{ formData: FormData }>());
export const startAssessmentSuccess = createAction('[Assessment] Start Success', props<{ id: string }>());
export const loadSections = createAction('[Assessment] Load Sections', props<{ id: string }>());
export const loadSectionsSuccess = createAction('[Assessment] Load Sections Success', props<{ headHtml: string; sections: ReportSection[] }>());
export const finalizeAssessment = createAction('[Assessment] Finalize', props<{ id: string }>());
export const finalizeSuccess = createAction('[Assessment] Finalize Success', props<{ filename: string }>());

// Advance to next unapproved section
export const advanceToNextUnapproved = createAction('[Assessment] Advance To Next Unapproved');
