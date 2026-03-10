import * as cheerio from 'cheerio';
import logger from '../utils/logging';

export interface ReportSection {
  index: number;
  title: string;
  html: string;
  status: 'pending' | 'approved' | 'edited';
  originalHtml: string;
}

/**
 * Parse an HTML report into sections split at heading boundaries (h1, h2).
 * Returns the head HTML (styles/meta) and an array of sections.
 */
export function parseReportHtml(html: string): { headHtml: string; sections: ReportSection[] } {
  const $ = cheerio.load(html);

  // Extract head content (styles, meta)
  const headHtml = $('head').html() || '';

  const body = $('body');
  if (!body.length) {
    return { headHtml, sections: [{ index: 0, title: 'Full Report', html, status: 'pending', originalHtml: html }] };
  }

  const sections: ReportSection[] = [];
  let currentTitle = '';
  let currentParts: string[] = [];
  let sectionIndex = 0;

  body.children().each((_i, el) => {
    const tag = (el as any).tagName?.toLowerCase();
    const outerHtml = $.html(el);

    if (tag === 'h1' || tag === 'h2') {
      // Flush previous section
      if (currentParts.length > 0) {
        const sectionHtml = currentParts.join('\n');
        sections.push({
          index: sectionIndex,
          title: currentTitle || `Section ${sectionIndex + 1}`,
          html: sectionHtml,
          status: 'pending',
          originalHtml: sectionHtml,
        });
        sectionIndex++;
      }
      currentTitle = $(el).text().trim();
      currentParts = [outerHtml];
    } else {
      currentParts.push(outerHtml);
    }
  });

  // Flush final section
  if (currentParts.length > 0) {
    const sectionHtml = currentParts.join('\n');
    sections.push({
      index: sectionIndex,
      title: currentTitle || `Section ${sectionIndex + 1}`,
      html: sectionHtml,
      status: 'pending',
      originalHtml: sectionHtml,
    });
  }

  logger.info(`Parsed report into ${sections.length} sections`);
  return { headHtml, sections };
}

/**
 * Reassemble sections into a complete HTML document.
 */
export function reassembleReport(headHtml: string, sections: ReportSection[]): string {
  const bodyHtml = sections.map((s) => s.html).join('\n');
  return `<!DOCTYPE html>
<html>
<head>
${headHtml}
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

/**
 * Update a single section's HTML content.
 */
export function updateSectionHtml(
  sections: ReportSection[],
  index: number,
  newHtml: string
): ReportSection[] {
  return sections.map((s) =>
    s.index === index ? { ...s, html: newHtml, status: 'edited' as const } : s
  );
}

/**
 * Reset a section to its original HTML.
 */
export function resetSection(sections: ReportSection[], index: number): ReportSection[] {
  return sections.map((s) =>
    s.index === index ? { ...s, html: s.originalHtml, status: 'pending' as const } : s
  );
}

/**
 * Mark a section as approved.
 */
export function approveSection(sections: ReportSection[], index: number): ReportSection[] {
  return sections.map((s) =>
    s.index === index ? { ...s, status: 'approved' as const } : s
  );
}

/**
 * Approve all sections.
 */
export function approveAllSections(sections: ReportSection[]): ReportSection[] {
  return sections.map((s) => ({ ...s, status: 'approved' as const }));
}
