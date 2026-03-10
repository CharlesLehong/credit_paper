import axios from 'axios';
import * as gemini_client from './geminiClient';
import { settings } from '../config/settings';
import { push_log } from '../services/logManager';
import logger from '../utils/logging';

/**
 * Generate a business description by scraping the company website
 * and synthesizing with Gemini.
 */
export async function generate_business_description(
  task_id: string,
  company_name: string,
  website_url?: string,
  model?: string
): Promise<string> {
  push_log(task_id, 'stage', JSON.stringify({ stage: 'business_desc', status: 'running' }));

  let scraped_content = '';

  // Scrape website using Firecrawl if URL provided
  if (website_url && settings.firecrawl_api_key) {
    try {
      push_log(task_id, 'log', `Scraping ${website_url} with Firecrawl...`);
      scraped_content = await scrape_with_firecrawl(website_url);
      push_log(task_id, 'log', `Scraped ${scraped_content.length} characters`);
    } catch (err) {
      push_log(task_id, 'log', `Scraping failed: ${(err as Error).message}`);
      logger.warn(`Firecrawl scrape failed for ${website_url}: ${(err as Error).message}`);
    }
  }

  // Generate business description with Gemini
  push_log(task_id, 'log', 'Generating business description with Gemini...');

  const prompt = build_business_desc_prompt(company_name, scraped_content);
  const description = await gemini_client.generate_content(prompt, undefined, {
    model,
    temperature: 0.3,
    max_output_tokens: 4096,
  });

  push_log(task_id, 'log', 'Business description generated');
  push_log(task_id, 'stage', JSON.stringify({ stage: 'business_desc', status: 'complete' }));

  return description.trim();
}

async function scrape_with_firecrawl(url: string): Promise<string> {
  const response = await axios.post(
    'https://api.firecrawl.dev/v1/scrape',
    {
      url,
      formats: ['markdown'],
    },
    {
      headers: {
        Authorization: `Bearer ${settings.firecrawl_api_key}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    }
  );

  return response.data?.data?.markdown || '';
}

function build_business_desc_prompt(company_name: string, scraped_content: string): string {
  let prompt = `Write a concise business description for "${company_name}" suitable for inclusion in a financial condition assessment report.

The description should cover:
- Nature of business and primary activities
- Industry sector
- Key products/services
- Market position (if determinable)
- Any notable characteristics relevant to credit assessment

Keep the description factual, concise (2-4 paragraphs), and written in a formal financial assessment style.`;

  if (scraped_content) {
    prompt += `\n\nUse the following scraped website content as a source:\n\n${scraped_content}`;
  } else {
    prompt += `\n\nNote: No website content was available. Generate a description based on the company name and any general knowledge available.`;
  }

  return prompt;
}
