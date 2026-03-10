import logger from '../utils/logging';

export interface PromptData {
  metadata: Record<string, any>;
  sections: Record<string, string>;
}

/**
 * Assemble a full prompt string from prompt sections.
 * Sections are concatenated in order, separated by double newlines.
 */
export function assemblePrompt(promptData: PromptData): string {
  const parts: string[] = [];

  // Add metadata context if present
  if (promptData.metadata?.description) {
    parts.push(`# ${promptData.metadata.description}`);
  }

  // Add sections in order
  for (const [key, content] of Object.entries(promptData.sections)) {
    if (content && content.trim()) {
      parts.push(content.trim());
    }
  }

  const assembled = parts.join('\n\n');
  logger.debug(`Assembled prompt: ${assembled.length} characters from ${Object.keys(promptData.sections).length} sections`);
  return assembled;
}

/**
 * Build the full report generation prompt with few-shot examples.
 */
export function buildReportPrompt(
  instructions: PromptData,
  financialData: string,
  businessDescription: string,
  fewShotExamples?: { input: string; output: string }[]
): string {
  const parts: string[] = [];

  // System instructions
  parts.push(assemblePrompt(instructions));

  // Few-shot examples
  if (fewShotExamples && fewShotExamples.length > 0) {
    parts.push('\n## Examples\n');
    for (const example of fewShotExamples) {
      parts.push('### Example Input:');
      parts.push(example.input);
      parts.push('### Example Output:');
      parts.push(example.output);
    }
  }

  // Actual input
  parts.push('\n## Financial Data\n');
  parts.push(financialData);

  if (businessDescription) {
    parts.push('\n## Business Description\n');
    parts.push(businessDescription);
  }

  parts.push('\n## Your Task\n');
  parts.push('Generate the Financial Condition Assessment Report based on the above data and instructions.');

  return parts.join('\n\n');
}

/**
 * Build the audit prompt.
 */
export function buildAuditPrompt(
  auditCriteria: PromptData,
  reportHtml: string,
  financialData: string
): string {
  const parts: string[] = [];

  parts.push(assemblePrompt(auditCriteria));
  parts.push('\n## Report to Audit\n');
  parts.push(reportHtml);
  parts.push('\n## Source Financial Data\n');
  parts.push(financialData);
  parts.push('\n## Your Task\n');
  parts.push('Audit the above report against the criteria and provide your assessment for each category.');

  return parts.join('\n\n');
}

/**
 * Build the comparison prompt.
 */
export function buildComparisonPrompt(
  humanReport: string,
  llmReport: string
): string {
  return `## Human Report\n\n${humanReport}\n\n## LLM Report\n\n${llmReport}\n\n## Your Task\n\nCompare the two reports above. Identify differences in structure, content accuracy, tone, and completeness. Provide a detailed comparison report in HTML format.`;
}
