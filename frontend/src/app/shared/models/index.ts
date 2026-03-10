// ── Assessment ──
export interface Assessment {
  id: string;
  phase: AssessmentPhase;
  modelChoice: string | null;
  headHtml: string | null;
  sections: ReportSection[] | null;
  pendingAiProposals: Record<number, string> | null;
  chatHistories: Record<number, ChatMessage[]> | null;
  reportFilename: string | null;
  reportName: string | null;
  companyName: string | null;
  promptSet: string | null;
  inputFiles: string[] | null;
  changes: Record<string, unknown> | null;
  createdAt: string;
  generatedAt: string | null;
  finalizedAt: string | null;
}

export type AssessmentPhase = 'idle' | 'generating' | 'review' | 'complete' | 'error';

export interface ReportSection {
  index: number;
  title: string;
  html: string;
  status: 'pending' | 'approved' | 'edited';
  originalHtml: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AssessmentStatus {
  phase: AssessmentPhase;
  sectionCount: number;
  approvedCount: number;
}

export interface StartAssessmentConfig {
  companyName: string;
  reportName: string;
  modelChoice?: string;
  promptSet?: string;
  websiteUrl?: string;
}

// ── Prompts ──
export interface PromptSet {
  slug: string;
  displayName: string;
  description: string | null;
  isDefault: boolean;
  clonedFrom: string | null;
  createdAt: string;
}

export interface Prompt {
  id: number;
  promptSet: string;
  promptName: string;
  metadata: Record<string, unknown> | null;
  sections: Record<string, string> | null;
  updatedAt: string | null;
}

export interface PromptVersion {
  id: number;
  promptSet: string;
  promptName: string;
  timestamp: string;
  metadata: Record<string, unknown> | null;
  sections: Record<string, string> | null;
  createdAt: string;
}

// ── Examples ──
export interface Example {
  prefix: string;
  displayName: string;
  createdAt: string;
  files: ExampleFile[];
}

export interface ExampleFile {
  id: number;
  prefix: string;
  filename: string;
  fileType: string;
  sizeBytes: number;
  storagePath: string;
}

// ── Reports ──
export interface Report {
  id: number;
  filename: string;
  companyName: string | null;
  storagePath: string;
  sizeBytes: number;
  reportType: string;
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
export interface PipelineConfig {
  stages: string[];
  companyName?: string;
  websiteUrl?: string;
  model?: string;
  promptSet?: string;
}
