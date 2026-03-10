import axios from 'axios';
import * as geminiClient from './geminiClient';
import { settings } from '../config/settings';
import { pushLog } from '../services/logManager';
import logger from '../utils/logging';

/**
 * Generate a business description by scraping the company website
 * and synthesizing with Gemini.
 */
export async function generateBusinessDescription(
  taskId: string,
  companyName: string,
  websiteUrl?: string,
  model?: string
): Promise<string> {
  pushLog(taskId, 'stage', JSON.stringify({ stage: 'business_desc', status: 'running' }));

  let scrapedContent = '';

  // Scrape website using Firecrawl if URL provided
  if (websiteUrl && settings.firecrawlApiKey) {
    try {
      pushLog(taskId, 'log', `Scraping ${websiteUrl} with Firecrawl...`);
      scrapedContent = await scrapeWithFirecrawl(websiteUrl);
      pushLog(taskId, 'log', `Scraped ${scrapedContent.length} characters`);
    } catch (err) {
      pushLog(taskId, 'log', `Scraping failed: ${(err as Error).message}`);
      logger.warn(`Firecrawl scrape failed for ${websiteUrl}: ${(err as Error).message}`);
    }
  }

  // Generate business description with Gemini
  pushLog(taskId, 'log', 'Generating business description with Gemini...');

  const prompt = buildBusinessDescPrompt(companyName, scrapedContent);
  const description = await geminiClient.generateContent(prompt, undefined, {
    model,
    temperature: 0.3,
    maxOutputTokens: 4096,
  });

  pushLog(taskId, 'log', 'Business description generated');
  pushLog(taskId, 'stage', JSON.stringify({ stage: 'business_desc', status: 'complete' }));

  return description.trim();
}

async function scrapeWithFirecrawl(url: string): Promise<string> {
  const response = await axios.post(
    'https://api.firecrawl.dev/v1/scrape',
    {
      url,
      formats: ['markdown'],
    },
    {
      headers: {
        Authorization: `Bearer ${settings.firecrawlApiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    }
  );

  return response.data?.data?.markdown || '';
}

function buildBusinessDescPrompt(companyName: string, scrapedContent: string): string {
  let prompt = `Write a concise business description for "${companyName}" suitable for inclusion in a financial condition assessment report.

The description should cover:
- Nature of business and primary activities
- Industry sector
- Key products/services
- Market position (if determinable)
- Any notable characteristics relevant to credit assessment

Keep the description factual, concise (2-4 paragraphs), and written in a formal financial assessment style.`;

  if (scrapedContent) {
    prompt += `\n\nUse the following scraped website content as a source:\n\n${scrapedContent}`;
  } else {
    prompt += `\n\nNote: No website content was available. Generate a description based on the company name and any general knowledge available.`;
  }

  return prompt;
}
