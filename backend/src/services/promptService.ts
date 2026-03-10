import { get_connection } from '../config/database';
import { PromptSet, Prompt, PromptVersion } from '../entities/prompt';
import { PromptData } from '../core/promptBuilder';
import logger from '../utils/logging';

export class PromptService {
  // ── Prompt Sets ──

  async list_prompt_sets(): Promise<PromptSet[]> {
    const repo = get_connection().getRepository(PromptSet);
    return repo.find({ order: { created_at: 'DESC' } });
  }

  async get_prompt_set(id: string): Promise<PromptSet | undefined> {
    const repo = get_connection().getRepository(PromptSet);
    return repo.findOne({ where: { id } });
  }

  async create_prompt_set(data: Partial<PromptSet>): Promise<PromptSet> {
    const repo = get_connection().getRepository(PromptSet);
    const set = repo.create(data);
    return repo.save(set);
  }

  async update_prompt_set(id: string, data: Partial<PromptSet>): Promise<PromptSet> {
    const repo = get_connection().getRepository(PromptSet);
    await repo.update(id, data);
    return (await repo.findOne({ where: { id } }))!;
  }

  async delete_prompt_set(id: string): Promise<void> {
    const conn = get_connection();
    // Delete associated prompts and versions first
    await conn.getRepository(PromptVersion).delete({ prompt_set_id: id });
    await conn.getRepository(Prompt).delete({ prompt_set_id: id });
    await conn.getRepository(PromptSet).delete(id);
  }

  async clone_prompt_set(source_id: string, name: string): Promise<PromptSet> {
    const conn = get_connection();
    const source_set = await this.get_prompt_set(source_id);
    if (!source_set) throw new Error(`Prompt set "${source_id}" not found`);

    // Create new set
    const new_set = await this.create_prompt_set({
      name,
      description: source_set.description,
      cloned_from: source_id,
    });

    // Clone all prompts
    const prompts = await conn.getRepository(Prompt).find({ where: { prompt_set_id: source_id } });
    for (const prompt of prompts) {
      await conn.getRepository(Prompt).save(
        conn.getRepository(Prompt).create({
          prompt_set_id: new_set.id,
          prompt_name: prompt.prompt_name,
          metadata: prompt.metadata,
          sections: prompt.sections,
        })
      );
    }

    return new_set;
  }

  async set_default_prompt_set(id: string): Promise<void> {
    const conn = get_connection();
    const repo = conn.getRepository(PromptSet);
    // Clear all defaults
    await repo.update({}, { is_default: false });
    // Set new default
    await repo.update(id, { is_default: true });
  }

  async get_default_prompt_set(): Promise<PromptSet | undefined> {
    const repo = get_connection().getRepository(PromptSet);
    return repo.findOne({ where: { is_default: true } });
  }

  // ── Prompts ──

  async list_prompts(prompt_set_id: string): Promise<Prompt[]> {
    const repo = get_connection().getRepository(Prompt);
    return repo.find({ where: { prompt_set_id }, order: { prompt_name: 'ASC' } });
  }

  async get_prompt(prompt_set_id: string, prompt_name: string): Promise<Prompt | undefined> {
    const repo = get_connection().getRepository(Prompt);
    return repo.findOne({ where: { prompt_set_id, prompt_name } });
  }

  async save_prompt(
    prompt_set_id: string,
    prompt_name: string,
    metadata: Record<string, any>,
    sections: Record<string, string>
  ): Promise<Prompt> {
    const repo = get_connection().getRepository(Prompt);
    let prompt = await repo.findOne({ where: { prompt_set_id, prompt_name } });

    // Save version before updating
    if (prompt) {
      await this.create_version(prompt_set_id, prompt_name, prompt.metadata || {}, prompt.sections || {});
    }

    if (prompt) {
      prompt.metadata = metadata;
      prompt.sections = sections;
      prompt.updated_at = new Date();
      return repo.save(prompt);
    } else {
      prompt = repo.create({ prompt_set_id, prompt_name, metadata, sections, updated_at: new Date() });
      return repo.save(prompt);
    }
  }

  async delete_prompt(prompt_set_id: string, prompt_name: string): Promise<void> {
    const conn = get_connection();
    await conn.getRepository(PromptVersion).delete({ prompt_set_id, prompt_name });
    await conn.getRepository(Prompt).delete({ prompt_set_id, prompt_name });
  }

  // ── Versions ──

  async create_version(
    prompt_set_id: string,
    prompt_name: string,
    metadata: Record<string, any>,
    sections: Record<string, string>
  ): Promise<PromptVersion> {
    const repo = get_connection().getRepository(PromptVersion);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const version = repo.create({ prompt_set_id, prompt_name, timestamp, metadata, sections });
    return repo.save(version);
  }

  async list_versions(prompt_set_id: string, prompt_name: string): Promise<PromptVersion[]> {
    const repo = get_connection().getRepository(PromptVersion);
    return repo.find({
      where: { prompt_set_id, prompt_name },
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
      version.prompt_set_id,
      version.prompt_name,
      version.metadata || {},
      version.sections || {}
    );
  }

  // ── Prompt Assembly ──

  async get_prompt_data(prompt_set_id: string, prompt_name: string): Promise<PromptData> {
    const prompt = await this.get_prompt(prompt_set_id, prompt_name);
    if (!prompt) throw new Error(`Prompt "${prompt_name}" not found in set "${prompt_set_id}"`);

    return {
      metadata: prompt.metadata || {},
      sections: prompt.sections || {},
    };
  }
}

export const prompt_service = new PromptService();
