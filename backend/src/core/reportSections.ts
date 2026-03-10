import * as cheerio from 'cheerio';
import logger from '../utils/logging';

export interface ReportSection {
  index: number;
  title: string;
  html: string;
  status: 'pending' | 'approved' | 'edited';
  original_html: string;
}

// Div classes that are structural wrappers (should be flattened, not treated as content)
const WRAPPER_CLASSES = new Set(['container', 'content', 'wrapper', 'main', 'page']);
// Div classes that are decorative (skip entirely)
const SKIP_CLASSES = new Set(['page-break']);

/**
 * Parse an HTML report into sections split at heading boundaries.
 * Handles flat structures, wrapper divs, and auto-detects heading level.
 */
export function parse_report_html(html: string): { head_html: string; sections: ReportSection[] } {
  const $ = cheerio.load(html);

  // Extract head content (styles, meta)
  const head_html = $('head').html() || '';

  const body = $('body');
  if (!body.length) {
    // No <body> tag — treat entire HTML as single section
    return {
      head_html,
      sections: [{ index: 0, title: 'Full Report', html, status: 'pending', original_html: html }],
    };
  }

  // Collect all content-level elements, flattening wrapper divs
  const elements: { html: string; tag_name: string }[] = [];
  collect_elements($, body, elements);

  // Detect which heading level to split on
  const split_tag = detect_split_heading(elements);
  logger.info(`Splitting report on <${split_tag}> (found ${elements.filter(e => e.tag_name === split_tag).length} occurrences)`);

  // Split at heading boundaries
  const sections: ReportSection[] = [];
  let current_title = '';
  let current_parts: string[] = [];

  for (const el of elements) {
    if (el.tag_name === split_tag) {
      // Flush previous section
      if (current_parts.length > 0) {
        flush_section(sections, current_title, current_parts);
      }
      // Extract title text from the heading HTML
      const heading$ = cheerio.load(el.html);
      current_title = heading$('*').first().text().trim();
      current_parts = [el.html];
    } else {
      current_parts.push(el.html);
    }
  }

  // Flush final section
  if (current_parts.length > 0) {
    flush_section(sections, current_title, current_parts);
  }

  logger.info(`Parsed report into ${sections.length} sections`);
  return { head_html, sections };
}

/**
 * Recursively collect content elements, flattening wrapper divs and <section> tags.
 */
function collect_elements(
  $: cheerio.CheerioAPI,
  parent: cheerio.Cheerio<any>,
  result: { html: string; tag_name: string }[]
): void {
  parent.children().each((_i, el) => {
    const tag_name = (el as any).tagName?.toLowerCase() || '';

    // Skip text nodes that are whitespace-only
    if ((el as any).type === 'text') {
      const text = $(el).text().trim();
      if (text) {
        result.push({ html: $.html(el), tag_name: '' });
      }
      return;
    }

    // Skip non-element nodes
    if ((el as any).type !== 'tag') return;

    const classes = new Set(
      ($(el).attr('class') || '').split(/\s+/).filter(Boolean)
    );

    // Skip decorative divs (page-break, etc.)
    if (tag_name === 'div' && has_intersection(classes, SKIP_CLASSES)) {
      return;
    }

    // Recurse into wrapper divs
    if (tag_name === 'div' && (has_intersection(classes, WRAPPER_CLASSES) || classes.size === 0)) {
      // Check if this div has headings inside — if so, flatten it
      const inner_html = $.html(el);
      if (/<h[1-3][\s>]/i.test(inner_html)) {
        collect_elements($, $(el), result);
        return;
      }
    }

    // Recurse into <section> elements
    if (tag_name === 'section') {
      collect_elements($, $(el), result);
      return;
    }

    // It's a real content element — keep it
    result.push({ html: $.html(el), tag_name });
  });
}

/**
 * Detect which heading level to split on.
 * Uses the first level (h1, h2, h3) with 2+ occurrences.
 * Falls back to h2.
 */
function detect_split_heading(elements: { html: string; tag_name: string }[]): string {
  const counts: Record<string, number> = {};
  for (const el of elements) {
    if (['h1', 'h2', 'h3'].includes(el.tag_name)) {
      counts[el.tag_name] = (counts[el.tag_name] || 0) + 1;
    }
  }

  for (const level of ['h1', 'h2', 'h3']) {
    if ((counts[level] || 0) >= 2) return level;
  }
  return 'h2';
}

function flush_section(
  sections: ReportSection[],
  title: string,
  parts: string[]
): void {
  const html = parts.join('\n');
  sections.push({
    index: sections.length,
    title: title || (sections.length === 0 ? 'Cover Page' : `Section ${sections.length + 1}`),
    html,
    status: 'pending',
    original_html: html,
  });
}

function has_intersection(a: Set<string>, b: Set<string>): boolean {
  for (const item of a) {
    if (b.has(item)) return true;
  }
  return false;
}

/**
 * Reassemble sections into a complete HTML document.
 */
export function reassemble_report(head_html: string, sections: ReportSection[]): string {
  const body_html = sections.map((s) => s.html).join('\n');
  return `<!DOCTYPE html>
<html>
<head>
${head_html}
</head>
<body>
${body_html}
</body>
</html>`;
}

/**
 * Update a single section's HTML content.
 */
export function update_section_html(
  sections: ReportSection[],
  index: number,
  new_html: string
): ReportSection[] {
  return sections.map((s) =>
    s.index === index ? { ...s, html: new_html, status: 'edited' as const } : s
  );
}

/**
 * Reset a section to its original HTML.
 */
export function reset_section(sections: ReportSection[], index: number): ReportSection[] {
  return sections.map((s) =>
    s.index === index ? { ...s, html: s.original_html, status: 'pending' as const } : s
  );
}

/**
 * Mark a section as approved.
 */
export function approve_section(sections: ReportSection[], index: number): ReportSection[] {
  return sections.map((s) =>
    s.index === index ? { ...s, status: 'approved' as const } : s
  );
}

/**
 * Approve all sections.
 */
export function approve_all_sections(sections: ReportSection[]): ReportSection[] {
  return sections.map((s) => ({ ...s, status: 'approved' as const }));
}
