import { get_connection } from '../config/database';
import { PromptSet } from '../entities/PromptSet';
import { Prompt } from '../entities/Prompt';
import { PromptVersion } from '../entities/PromptVersion';
import { PromptData } from '../core/promptBuilder';
import logger from '../utils/logging';

export class PromptService {
  // ── Prompt Sets ──

  async list_prompt_sets(): Promise<PromptSet[]> {
    const repo = get_connection().getRepository(PromptSet);
    return repo.find({ order: { created_at: 'DESC' } });
  }

  async get_prompt_set(slug: string): Promise<PromptSet | undefined> {
    const repo = get_connection().getRepository(PromptSet);
    return repo.findOne({ where: { slug } });
  }

  async create_prompt_set(data: Partial<PromptSet>): Promise<PromptSet> {
    const repo = get_connection().getRepository(PromptSet);
    const set = repo.create(data);
    return repo.save(set);
  }

  async update_prompt_set(slug: string, data: Partial<PromptSet>): Promise<PromptSet> {
    const repo = get_connection().getRepository(PromptSet);
    await repo.update({ slug }, data);
    return (await repo.findOne({ where: { slug } }))!;
  }

  async delete_prompt_set(slug: string): Promise<void> {
    const conn = get_connection();
    // Delete associated prompts and versions first
    await conn.getRepository(PromptVersion).delete({ prompt_set: slug });
    await conn.getRepository(Prompt).delete({ prompt_set: slug });
    await conn.getRepository(PromptSet).delete({ slug });
  }

  async clone_prompt_set(source_slug: string, new_slug: string, display_name: string): Promise<PromptSet> {
    const conn = get_connection();
    const source_set = await this.get_prompt_set(source_slug);
    if (!source_set) throw new Error(`Prompt set "${source_slug}" not found`);

    // Create new set
    const new_set = await this.create_prompt_set({
      slug: new_slug,
      display_name,
      description: source_set.description,
      cloned_from: source_slug,
    });

    // Clone all prompts
    const prompts = await conn.getRepository(Prompt).find({ where: { prompt_set: source_slug } });
    for (const prompt of prompts) {
      await conn.getRepository(Prompt).save(
        conn.getRepository(Prompt).create({
          prompt_set: new_slug,
          prompt_name: prompt.prompt_name,
          metadata: prompt.metadata,
          sections: prompt.sections,
        })
      );
    }

    return new_set;
  }

  async set_default_prompt_set(slug: string): Promise<void> {
    const conn = get_connection();
    const repo = conn.getRepository(PromptSet);
    // Clear all defaults
    await repo.update({}, { is_default: false });
    // Set new default
    await repo.update({ slug }, { is_default: true });
  }

  async get_default_prompt_set(): Promise<PromptSet | undefined> {
    const repo = get_connection().getRepository(PromptSet);
    return repo.findOne({ where: { is_default: true } });
  }

  // ── Prompts ──

  async list_prompts(prompt_set: string): Promise<Prompt[]> {
    const repo = get_connection().getRepository(Prompt);
    return repo.find({ where: { prompt_set }, order: { prompt_name: 'ASC' } });
  }

  async get_prompt(prompt_set: string, prompt_name: string): Promise<Prompt | undefined> {
    const repo = get_connection().getRepository(Prompt);
    return repo.findOne({ where: { prompt_set, prompt_name } });
  }

  async save_prompt(
    prompt_set: string,
    prompt_name: string,
    metadata: Record<string, any>,
    sections: Record<string, string>
  ): Promise<Prompt> {
    const repo = get_connection().getRepository(Prompt);
    let prompt = await repo.findOne({ where: { prompt_set, prompt_name } });

    // Save version before updating
    if (prompt) {
      await this.create_version(prompt_set, prompt_name, prompt.metadata || {}, prompt.sections || {});
    }

    if (prompt) {
      prompt.metadata = metadata;
      prompt.sections = sections;
      prompt.updated_at = new Date();
      return repo.save(prompt);
    } else {
      prompt = repo.create({ prompt_set, prompt_name, metadata, sections, updated_at: new Date() });
      return repo.save(prompt);
    }
  }

  async delete_prompt(prompt_set: string, prompt_name: string): Promise<void> {
    const conn = get_connection();
    await conn.getRepository(PromptVersion).delete({ prompt_set, prompt_name });
    await conn.getRepository(Prompt).delete({ prompt_set, prompt_name });
  }

  // ── Versions ──

  async create_version(
    prompt_set: string,
    prompt_name: string,
    metadata: Record<string, any>,
    sections: Record<string, string>
  ): Promise<PromptVersion> {
    const repo = get_connection().getRepository(PromptVersion);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const version = repo.create({ prompt_set, prompt_name, timestamp, metadata, sections });
    return repo.save(version);
  }

  async list_versions(prompt_set: string, prompt_name: string): Promise<PromptVersion[]> {
    const repo = get_connection().getRepository(PromptVersion);
    return repo.find({
      where: { prompt_set, prompt_name },
      order: { created_at: 'DESC' },
    });
  }

  async get_version(id: string): Promise<PromptVersion | undefined> {
    const repo = get_connection().getRepository(PromptVersion);
    return repo.findOne({ where: { id } });
  }

  async revert_to_version(id: string): Promise<Prompt> {
    const version = await this.get_version(id);
    if (!version) throw new Error(`Version ${id} not found`);

    return this.save_prompt(
      version.prompt_set,
      version.prompt_name,
      version.metadata || {},
      version.sections || {}
    );
  }

  // ── Prompt Assembly ──

  async get_prompt_data(prompt_set: string, prompt_name: string): Promise<PromptData> {
    const prompt = await this.get_prompt(prompt_set, prompt_name);
    if (!prompt) throw new Error(`Prompt "${prompt_name}" not found in set "${prompt_set}"`);

    return {
      metadata: prompt.metadata || {},
      sections: prompt.sections || {},
    };
  }
}

export const prompt_service = new PromptService();
