// ── Assessment ──
export interface Assessment {
  id: string;
  statusId: number;
  statusName: string;
  modelChoice: string | null;
  reportName: string | null;
  promptSet: string | null;
  files: AssessmentFile[];
  createdBy: string;
  generationTimeMs: number | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  createdAt: string;
  generatedAt: string | null;
  finalizedAt: string | null;
}

export interface AssessmentSection {
  id: string;
  sortOrder: number;
  title: string;
  content: string;
  originalContent: string;
  sectionStatusId: number;
  activeVersionId: string | null;
}

export interface AssessmentSectionVersion {
  id: string;
  title: string;
  content: string;
  versionTypeId: number;
  createdAt: string;
  isActive: boolean;
}

export interface AssessmentFile {
  id: string;
  fileTypeId: number;
  fileType: { id: number; name: string };
  filename: string;
  storagePath: string;
  sizeBytes: number;
  createdAt: string;
}

export interface AssessmentLog {
  id: string;
  assessmentId: string;
  eventTypeId: number;
  eventType: { id: number; name: string };
  data: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface SectionChat {
  id: string;
  sectionId: string;
  isActive: boolean;
  createdAt: string;
  messages: SectionChatMessage[];
}

export interface SectionChatMessage {
  id: string;
  chatId: string;
  chatRoleId: number;  // 1=User, 2=Model
  content: string;
  versionId: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  createdAt: string;
}

export interface AssessmentAudit {
  content: string;
  inputTokens: number | null;
  outputTokens: number | null;
  createdAt: string;
}

export interface AssessmentComparison {
  content: string;
  humanReportFilename: string;
  inputTokens: number | null;
  outputTokens: number | null;
  createdAt: string;
}

export interface AssessmentStatus {
  statusId: number;
  statusName: string;
  sectionCount: number;
  approvedCount: number;
}

export interface StartAssessmentConfig {
  reportName: string;
  modelChoice?: string;
  promptSet?: string;
  websiteUrl?: string;
}

// ── Prompts ──
export interface PromptSet {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  clonedFrom: string | null;
  createdBy: string;
  createdAt: string;
}

export interface Prompt {
  id: string;
  promptSetId: string;
  promptName: string;
  promptTypeId: number;  // 1=Assessment, 2=Audit
  createdBy: string;
  updatedAt: string | null;
  sections: PromptSection[];
}

export interface PromptSection {
  id: string;
  promptId: string;
  title: string;
  description: string | null;
  content: string | null;
  sortOrder: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromptVersion {
  id: string;
  promptId: string;
  timestamp: string;
  sections: PromptVersionSection[];
  createdBy: string;
  createdAt: string;
}

export interface PromptVersionSection {
  id: string;
  promptVersionId: string;
  title: string;
  content: string | null;
  sortOrder: number;
  createdAt: string;
}

// ── Pipeline Files ──
export interface PipelineFileType {
  id: number;
  name: string;
}

export interface PipelineFile {
  id: string;
  pipelineId: string;
  fileTypeId: number;
  fileType: PipelineFileType;
  filename: string;
  sizeBytes: number;
  storagePath: string;
  createdAt: string;
}

// ── Settings ──
export interface KeysConfig {
  google_api_key: boolean;
  llamaparse_api_key: boolean;
  firecrawl_api_key: boolean;
  azure_storage: boolean;
}

export interface ModelsConfig {
  default_model: string;
  thinking_model: string;
  available: string[];
}

// ── SSE ──
export interface SseEvent {
  type: 'log' | 'stage' | 'section' | 'complete' | 'error';
  data?: string;
}

export interface StageEvent {
  stage: string;
  status: 'running' | 'complete' | 'error';
}

// ── Pipeline ──
export interface Pipeline {
  id: string;
  name: string;
  audit: boolean;
  compare: boolean;
  model: string;
  promptSetId: string | null;
  promptSet?: PromptSet;
  isDefault: boolean;
  createdBy: string;
  createdAt: string;
  files?: PipelineFile[];
}

export interface PipelineConfig {
  optionalStages?: string[];  // 'audit', 'compare'
  companyName?: string;
  websiteUrl?: string;
  model?: string;
  promptSet?: string;
}
