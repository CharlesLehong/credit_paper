import { Connection } from 'typeorm';
import { AssessmentFileType, AssessmentStatus, ChatRole, LogEventType, SectionStatus, VersionType } from '../entities/assessment';
import { PromptType } from '../entities/prompt';
import { PipelineFileType } from '../entities/pipeline';
import logger from '../utils/logging';

const ASSESSMENT_STATUSES = [
  { id: 1, name: 'Created' },
  { id: 2, name: 'In-progress' },
  { id: 3, name: 'Failed' },
  { id: 4, name: 'Complete' },
  { id: 5, name: 'Published' },
];

const SECTION_STATUSES = [
  { id: 1, name: 'Pending' },
  { id: 2, name: 'Approved' },
  { id: 3, name: 'Edited' },
];

const VERSION_TYPES = [
  { id: 1, name: 'Initial' },
  { id: 2, name: 'Edit' },
  { id: 3, name: 'AI Proposal' },
  { id: 4, name: 'Regenerated' },
];

const ASSESSMENT_FILE_TYPES = [
  { id: 1, name: 'Financial Ratio' },
  { id: 2, name: 'Audited Financial Statement' },
];

const CHAT_ROLES = [
  { id: 1, name: 'User' },
  { id: 2, name: 'Model' },
];

const LOG_EVENT_TYPES = [
  { id: 1, name: 'log' },
  { id: 2, name: 'stage' },
  { id: 3, name: 'section' },
  { id: 4, name: 'complete' },
  { id: 5, name: 'error' },
];

const PROMPT_TYPES = [
  { id: 1, name: 'Assessment' },
  { id: 2, name: 'Audit' },
];

const PIPELINE_FILE_TYPES = [
  { id: 1, name: 'Example' },
  { id: 2, name: 'Audit' },
  { id: 3, name: 'Prompt' },
  { id: 4, name: 'Comparison' },
];

async function seed_table(
  connection: Connection,
  entity: any,
  rows: { id: number; name: string }[],
  table_name: string
): Promise<void> {
  const repo = connection.getRepository(entity);
  for (const row of rows) {
    const existing = await repo.findOne({ where: { id: row.id } });
    if (!existing) {
      await repo.save(repo.create(row));
    }
  }
  logger.info(`Seeded ${table_name}: ${rows.length} rows`);
}

export async function seed_lookup_tables(connection: Connection): Promise<void> {
  await seed_table(connection, AssessmentFileType, ASSESSMENT_FILE_TYPES, 'assessment_file_types');
  await seed_table(connection, AssessmentStatus, ASSESSMENT_STATUSES, 'assessment_statuses');
  await seed_table(connection, ChatRole, CHAT_ROLES, 'chat_roles');
  await seed_table(connection, LogEventType, LOG_EVENT_TYPES, 'log_event_types');
  await seed_table(connection, SectionStatus, SECTION_STATUSES, 'section_statuses');
  await seed_table(connection, VersionType, VERSION_TYPES, 'version_types');
  await seed_table(connection, PromptType, PROMPT_TYPES, 'prompt_types');
  await seed_table(connection, PipelineFileType, PIPELINE_FILE_TYPES, 'pipeline_file_types');
}
