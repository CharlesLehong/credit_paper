import * as cheerio from 'cheerio';
import logger from '../utils/logging';

export interface ReportJson {
  title: string;
  sections: {
    heading: string;
    level: number;
    content: string;
    tables: any[];
  }[];
  metadata: {
    converted_at: string;
    section_count: number;
  };
}

/**
 * Convert an HTML report to structured JSON.
 */
export function html_to_json(html: string): ReportJson {
  const $ = cheerio.load(html);
  const sections: ReportJson['sections'] = [];

  const title = $('h1').first().text().trim() || 'Untitled Report';

  $('body')
    .children()
    .each((_i, el) => {
      const tag = (el as any).tagName?.toLowerCase();

      if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        sections.push({
          heading: $(el).text().trim(),
          level: parseInt(tag.charAt(1), 10),
          content: '',
          tables: [],
        });
      } else if (tag === 'table') {
        const table = parse_table($, el);
        if (sections.length > 0) {
          sections[sections.length - 1].tables.push(table);
        }
      } else {
        const text = $(el).text().trim();
        if (text && sections.length > 0) {
          sections[sections.length - 1].content += (sections[sections.length - 1].content ? '\n' : '') + text;
        }
      }
    });

  logger.info(`Converted HTML to JSON: ${sections.length} sections`);

  return {
    title,
    sections,
    metadata: {
      converted_at: new Date().toISOString(),
      section_count: sections.length,
    },
  };
}

function parse_table($: cheerio.CheerioAPI, table_el: any): any {
  const headers: string[] = [];
  const rows: string[][] = [];

  $(table_el)
    .find('thead tr th, thead tr td')
    .each((_i, th) => {
      headers.push($(th).text().trim());
    });

  $(table_el)
    .find('tbody tr')
    .each((_i, tr) => {
      const row: string[] = [];
      $(tr)
        .find('td')
        .each((_j, td) => {
          row.push($(td).text().trim());
        });
      rows.push(row);
    });

  return { headers, rows };
}
