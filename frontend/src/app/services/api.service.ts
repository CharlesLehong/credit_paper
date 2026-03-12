import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Assessment, AssessmentAudit, AssessmentComparison, AssessmentLog, AssessmentStatus, AssessmentSection, AssessmentSectionVersion,
  SectionChatMessage,
  PromptSet, Prompt, PromptVersion,
  PipelineFile,
  Pipeline,
  KeysConfig, ModelsConfig,
} from '../shared/models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  // ── Health ──
  health(): Observable<{ status: string }> {
    return this.http.get<{ status: string }>('/api/health');
  }

  // ── Assessment ──
  startAssessment(formData: FormData): Observable<{ id: string }> {
    return this.http.post<{ id: string }>('/api/assessment/start', formData);
  }

  getAssessmentStatus(id: string): Observable<AssessmentStatus> {
    return this.http.get<AssessmentStatus>(`/api/assessment/${id}/status`);
  }

  getAssessmentSections(id: string): Observable<{ sections: AssessmentSection[] }> {
    return this.http.get<{ sections: AssessmentSection[] }>(`/api/assessment/${id}/sections`);
  }

  updateSection(id: string, sectionId: string, content: string): Observable<AssessmentSection> {
    return this.http.put<AssessmentSection>(`/api/assessment/${id}/sections/${sectionId}`, { content });
  }

  approveSection(id: string, sectionId: string): Observable<AssessmentSection> {
    return this.http.put<AssessmentSection>(`/api/assessment/${id}/sections/${sectionId}/approve`, {});
  }

  resetSection(id: string, sectionId: string): Observable<AssessmentSection> {
    return this.http.put<AssessmentSection>(`/api/assessment/${id}/sections/${sectionId}/reset`, {});
  }

  aiUpdateSection(id: string, sectionId: string, formData: FormData): Observable<{ proposedContent: string; versionId: string; messages: SectionChatMessage[] }> {
    return this.http.post<{ proposedContent: string; versionId: string; messages: SectionChatMessage[] }>(`/api/assessment/${id}/sections/${sectionId}/ai-update`, formData);
  }

  getSectionChat(id: string, sectionId: string, all = false): Observable<{ messages: SectionChatMessage[] }> {
    const params = all ? '?all=true' : '';
    return this.http.get<{ messages: SectionChatMessage[] }>(`/api/assessment/${id}/sections/${sectionId}/chat${params}`);
  }

  acceptAiProposal(id: string, sectionId: string): Observable<AssessmentSection> {
    return this.http.put<AssessmentSection>(`/api/assessment/${id}/sections/${sectionId}/accept-ai`, {});
  }

  approveAllSections(id: string): Observable<{ sections: AssessmentSection[] }> {
    return this.http.put<{ sections: AssessmentSection[] }>(`/api/assessment/${id}/approve-all`, {});
  }

  getSectionVersions(id: string, sectionId: string): Observable<{ versions: AssessmentSectionVersion[] }> {
    return this.http.get<{ versions: AssessmentSectionVersion[] }>(`/api/assessment/${id}/sections/${sectionId}/versions`);
  }

  activateVersion(id: string, sectionId: string, versionId: string): Observable<AssessmentSection> {
    return this.http.put<AssessmentSection>(`/api/assessment/${id}/sections/${sectionId}/versions/${versionId}/activate`, {});
  }

  getAssessmentLogs(id: string): Observable<AssessmentLog[]> {
    return this.http.get<AssessmentLog[]>(`/api/assessment/${id}/logs/history`);
  }

  publishAssessment(id: string): Observable<{ status: string }> {
    return this.http.post<{ status: string }>(`/api/assessment/${id}/publish`, {});
  }

  downloadAssessmentReport(id: string): Observable<Blob> {
    return this.http.get(`/api/assessment/${id}/report/download`, { responseType: 'blob' });
  }

  regenerateWithAudit(id: string): Observable<{ taskId: string }> {
    return this.http.post<{ taskId: string }>(`/api/assessment/${id}/regenerate`, {});
  }

  getAssessmentAudit(id: string): Observable<AssessmentAudit> {
    return this.http.get<AssessmentAudit>(`/api/assessment/${id}/audit`);
  }

  compareWithHumanReport(id: string, formData: FormData): Observable<AssessmentComparison> {
    return this.http.post<AssessmentComparison>(`/api/assessment/${id}/compare`, formData);
  }

  getAssessmentComparison(id: string): Observable<AssessmentComparison> {
    return this.http.get<AssessmentComparison>(`/api/assessment/${id}/comparison`);
  }

  deleteAssessment(id: string): Observable<{ status: string }> {
    return this.http.delete<{ status: string }>(`/api/assessment/${id}`);
  }

  listPastAssessments(): Observable<Assessment[]> {
    return this.http.get<Assessment[]>('/api/assessment/past');
  }

  // ── Pipeline ──
  runPipeline(formData: FormData): Observable<{ taskId: string }> {
    return this.http.post<{ taskId: string }>('/api/pipeline/run', formData);
  }

  // ── Pipelines (saved configs) ──
  listPipelines(): Observable<Pipeline[]> {
    return this.http.get<Pipeline[]>('/api/pipelines');
  }

  getPipeline(id: string): Observable<Pipeline> {
    return this.http.get<Pipeline>(`/api/pipelines/${id}`);
  }

  createPipeline(data: Partial<Pipeline>): Observable<Pipeline> {
    return this.http.post<Pipeline>('/api/pipelines', data);
  }

  updatePipeline(id: string, data: Partial<Pipeline>): Observable<Pipeline> {
    return this.http.put<Pipeline>(`/api/pipelines/${id}`, data);
  }

  deletePipeline(id: string): Observable<{ status: string }> {
    return this.http.delete<{ status: string }>(`/api/pipelines/${id}`);
  }

  setDefaultPipeline(id: string): Observable<{ status: string }> {
    return this.http.put<{ status: string }>(`/api/pipelines/${id}/default`, {});
  }

  // ── Pipeline Files ──
  listPipelineFiles(pipelineId: string, typeId?: number): Observable<PipelineFile[]> {
    const params = typeId !== undefined ? `?typeId=${typeId}` : '';
    return this.http.get<PipelineFile[]>(`/api/pipelines/${pipelineId}/files${params}`);
  }

  uploadPipelineFiles(pipelineId: string, formData: FormData): Observable<PipelineFile[]> {
    return this.http.post<PipelineFile[]>(`/api/pipelines/${pipelineId}/files`, formData);
  }

  previewPipelineFile(pipelineId: string, fileId: string): Observable<string> {
    return this.http.get(`/api/pipelines/${pipelineId}/files/${fileId}/preview`, { responseType: 'text' });
  }

  deletePipelineFile(pipelineId: string, fileId: string): Observable<{ status: string }> {
    return this.http.delete<{ status: string }>(`/api/pipelines/${pipelineId}/files/${fileId}`);
  }

  // ── Prompt Sets ──
  listPromptSets(): Observable<PromptSet[]> {
    return this.http.get<PromptSet[]>('/api/prompt-sets');
  }

  getPromptSet(id: string): Observable<PromptSet> {
    return this.http.get<PromptSet>(`/api/prompt-sets/${id}`);
  }

  createPromptSet(data: Partial<PromptSet>): Observable<PromptSet> {
    return this.http.post<PromptSet>('/api/prompt-sets', data);
  }

  updatePromptSet(id: string, data: Partial<PromptSet>): Observable<PromptSet> {
    return this.http.put<PromptSet>(`/api/prompt-sets/${id}`, data);
  }

  clonePromptSet(id: string, name: string): Observable<PromptSet> {
    return this.http.post<PromptSet>(`/api/prompt-sets/${id}/clone`, { name });
  }

  setDefaultPromptSet(id: string): Observable<{ status: string }> {
    return this.http.put<{ status: string }>(`/api/prompt-sets/${id}/default`, {});
  }

  deletePromptSet(id: string): Observable<{ status: string }> {
    return this.http.delete<{ status: string }>(`/api/prompt-sets/${id}`);
  }

  // ── Prompts ──
  listPrompts(promptSetId: string): Observable<Prompt[]> {
    return this.http.get<Prompt[]>(`/api/prompts?set=${promptSetId}`);
  }

  getPrompt(id: string): Observable<Prompt> {
    return this.http.get<Prompt>(`/api/prompts/${id}`);
  }

  createPrompt(promptSetId: string, promptName: string, sections: { title: string; description?: string | null; content: string; sortOrder: number }[], promptTypeId?: number): Observable<Prompt> {
    return this.http.post<Prompt>('/api/prompts', { promptSetId, promptName, sections, promptTypeId });
  }

  updatePrompt(id: string, sections: { title: string; description?: string | null; content: string; sortOrder: number }[], promptTypeId?: number): Observable<Prompt> {
    return this.http.put<Prompt>(`/api/prompts/${id}`, { sections, promptTypeId });
  }

  deletePrompt(id: string): Observable<{ status: string }> {
    return this.http.delete<{ status: string }>(`/api/prompts/${id}`);
  }

  previewPrompt(id: string): Observable<{ text: string; characterCount: number }> {
    return this.http.get<{ text: string; characterCount: number }>(`/api/prompts/${id}/preview`);
  }

  listPromptVersions(id: string): Observable<PromptVersion[]> {
    return this.http.get<PromptVersion[]>(`/api/prompts/${id}/versions`);
  }

  getPromptVersion(id: string): Observable<PromptVersion> {
    return this.http.get<PromptVersion>(`/api/prompts/versions/${id}`);
  }

  revertPromptVersion(id: string): Observable<Prompt> {
    return this.http.post<Prompt>(`/api/prompts/versions/${id}/revert`, {});
  }

  // ── Settings ──
  getKeys(): Observable<KeysConfig> {
    return this.http.get<KeysConfig>('/api/settings/keys');
  }

  updateKeys(keys: Record<string, string>): Observable<{ status: string }> {
    return this.http.put<{ status: string }>('/api/settings/keys', keys);
  }

  getModels(): Observable<ModelsConfig> {
    return this.http.get<ModelsConfig>('/api/settings/models');
  }

  getDirectories(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>('/api/settings/directories');
  }
}
