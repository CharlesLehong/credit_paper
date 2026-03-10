import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Assessment, AssessmentStatus, ReportSection,
  PromptSet, Prompt, PromptVersion,
  Example, Report,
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

  getAssessmentSections(id: string): Observable<{ headHtml: string; sections: ReportSection[] }> {
    return this.http.get<{ headHtml: string; sections: ReportSection[] }>(`/api/assessment/${id}/sections`);
  }

  updateSection(id: string, index: number, html: string): Observable<ReportSection> {
    return this.http.put<ReportSection>(`/api/assessment/${id}/sections/${index}`, { html });
  }

  approveSection(id: string, index: number): Observable<ReportSection> {
    return this.http.put<ReportSection>(`/api/assessment/${id}/sections/${index}/approve`, {});
  }

  resetSection(id: string, index: number): Observable<ReportSection> {
    return this.http.put<ReportSection>(`/api/assessment/${id}/sections/${index}/reset`, {});
  }

  aiUpdateSection(id: string, index: number, formData: FormData): Observable<{ proposedHtml: string }> {
    return this.http.post<{ proposedHtml: string }>(`/api/assessment/${id}/sections/${index}/ai-update`, formData);
  }

  acceptAiProposal(id: string, index: number): Observable<ReportSection> {
    return this.http.put<ReportSection>(`/api/assessment/${id}/sections/${index}/accept-ai`, {});
  }

  approveAllSections(id: string): Observable<{ sections: ReportSection[] }> {
    return this.http.put<{ sections: ReportSection[] }>(`/api/assessment/${id}/approve-all`, {});
  }

  finalizeAssessment(id: string): Observable<{ filename: string }> {
    return this.http.post<{ filename: string }>(`/api/assessment/${id}/finalize`, {});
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

  // ── Prompt Sets ──
  listPromptSets(): Observable<PromptSet[]> {
    return this.http.get<PromptSet[]>('/api/prompt-sets');
  }

  getPromptSet(slug: string): Observable<PromptSet> {
    return this.http.get<PromptSet>(`/api/prompt-sets/${slug}`);
  }

  createPromptSet(data: Partial<PromptSet>): Observable<PromptSet> {
    return this.http.post<PromptSet>('/api/prompt-sets', data);
  }

  updatePromptSet(slug: string, data: Partial<PromptSet>): Observable<PromptSet> {
    return this.http.put<PromptSet>(`/api/prompt-sets/${slug}`, data);
  }

  clonePromptSet(slug: string, newSlug: string, displayName: string): Observable<PromptSet> {
    return this.http.post<PromptSet>(`/api/prompt-sets/${slug}/clone`, { newSlug, displayName });
  }

  setDefaultPromptSet(slug: string): Observable<{ status: string }> {
    return this.http.put<{ status: string }>(`/api/prompt-sets/${slug}/default`, {});
  }

  deletePromptSet(slug: string): Observable<{ status: string }> {
    return this.http.delete<{ status: string }>(`/api/prompt-sets/${slug}`);
  }

  // ── Prompts ──
  listPrompts(promptSet: string): Observable<Prompt[]> {
    return this.http.get<Prompt[]>(`/api/prompts?set=${promptSet}`);
  }

  getPrompt(promptSet: string, promptName: string): Observable<Prompt> {
    return this.http.get<Prompt>(`/api/prompts/${promptSet}/${promptName}`);
  }

  savePrompt(promptSet: string, promptName: string, metadata: Record<string, unknown>, sections: Record<string, string>): Observable<Prompt> {
    return this.http.put<Prompt>(`/api/prompts/${promptSet}/${promptName}`, { metadata, sections });
  }

  deletePrompt(promptSet: string, promptName: string): Observable<{ status: string }> {
    return this.http.delete<{ status: string }>(`/api/prompts/${promptSet}/${promptName}`);
  }

  previewPrompt(promptSet: string, promptName: string): Observable<{ text: string; characterCount: number }> {
    return this.http.get<{ text: string; characterCount: number }>(`/api/prompts/${promptSet}/${promptName}/preview`);
  }

  listPromptVersions(promptSet: string, promptName: string): Observable<PromptVersion[]> {
    return this.http.get<PromptVersion[]>(`/api/prompts/${promptSet}/${promptName}/versions`);
  }

  getPromptVersion(id: number): Observable<PromptVersion> {
    return this.http.get<PromptVersion>(`/api/prompts/versions/${id}`);
  }

  revertPromptVersion(id: number): Observable<Prompt> {
    return this.http.post<Prompt>(`/api/prompts/versions/${id}/revert`, {});
  }

  // ── Examples ──
  listExamples(): Observable<Example[]> {
    return this.http.get<Example[]>('/api/examples');
  }

  previewExample(prefix: string): Observable<string> {
    return this.http.get(`/api/examples/${prefix}/preview`, { responseType: 'text' });
  }

  uploadExample(formData: FormData): Observable<Example> {
    return this.http.post<Example>('/api/examples', formData);
  }

  deleteExample(prefix: string): Observable<{ status: string }> {
    return this.http.delete<{ status: string }>(`/api/examples/${prefix}`);
  }

  // ── Reports ──
  listReports(): Observable<Report[]> {
    return this.http.get<Report[]>('/api/reports');
  }

  previewReport(id: number): Observable<string> {
    return this.http.get(`/api/reports/${id}/preview`, { responseType: 'text' });
  }

  downloadReport(id: number): Observable<Blob> {
    return this.http.get(`/api/reports/${id}/download`, { responseType: 'blob' });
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
