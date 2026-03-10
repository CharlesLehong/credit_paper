import logger from '../utils/logging';

export interface PromptData {
  metadata: Record<string, any>;
  sections: Record<string, string>;
}

/**
 * Assemble a full prompt string from prompt sections.
 * Sections are concatenated in order, separated by double newlines.
 */
export function assemble_prompt(prompt_data: PromptData): string {
  const parts: string[] = [];

  // Add metadata context if present
  if (prompt_data.metadata?.description) {
    parts.push(`# ${prompt_data.metadata.description}`);
  }

  // Add sections in order
  for (const [key, content] of Object.entries(prompt_data.sections)) {
    if (content && content.trim()) {
      parts.push(content.trim());
    }
  }

  const assembled = parts.join('\n\n');
  logger.debug(`Assembled prompt: ${assembled.length} characters from ${Object.keys(prompt_data.sections).length} sections`);
  return assembled;
}

/**
 * Build the full report generation prompt with few-shot examples.
 */
export function build_report_prompt(
  instructions: PromptData,
  financial_data: string,
  business_description: string,
  few_shot_examples?: { input: string; output: string }[]
): string {
  const parts: string[] = [];

  // System instructions
  parts.push(assemble_prompt(instructions));

  // Few-shot examples
  if (few_shot_examples && few_shot_examples.length > 0) {
    parts.push('\n## Examples\n');
    for (const example of few_shot_examples) {
      parts.push('### Example Input:');
      parts.push(example.input);
      parts.push('### Example Output:');
      parts.push(example.output);
    }
  }

  // Actual input
  parts.push('\n## Financial Data\n');
  parts.push(financial_data);

  if (business_description) {
    parts.push('\n## Business Description\n');
    parts.push(business_description);
  }

  parts.push('\n## Your Task\n');
  parts.push('Generate the Financial Condition Assessment Report based on the above data and instructions.');

  return parts.join('\n\n');
}

/**
 * Build the audit prompt.
 */
export function build_audit_prompt(
  audit_criteria: PromptData,
  report_html: string,
  financial_data: string
): string {
  const parts: string[] = [];

  parts.push(assemble_prompt(audit_criteria));
  parts.push('\n## Report to Audit\n');
  parts.push(report_html);
  parts.push('\n## Source Financial Data\n');
  parts.push(financial_data);
  parts.push('\n## Your Task\n');
  parts.push('Audit the above report against the criteria and provide your assessment for each category.');

  return parts.join('\n\n');
}

/**
 * Build the comparison prompt.
 */
export function build_comparison_prompt(
  human_report: string,
  llm_report: string
): string {
  return `## Human Report\n\n${human_report}\n\n## LLM Report\n\n${llm_report}\n\n## Your Task\n\nCompare the two reports above. Identify differences in structure, content accuracy, tone, and completeness. Provide a detailed comparison report in HTML format.`;
}
