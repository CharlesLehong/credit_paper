import { get_connection } from '../config/database';
import { PromptSet, Prompt, PromptSection, PromptVersion, PromptVersionSection } from '../entities/prompt';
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
    // Cascade from Prompt handles PromptVersion → PromptVersionSection and PromptSection cleanup
    await conn.getRepository(Prompt).delete({ prompt_set_id: id });
    await conn.getRepository(PromptSet).delete(id);
  }

  async clone_prompt_set(source_id: string, name: string): Promise<PromptSet> {
    const conn = get_connection();
    const source_set = await this.get_prompt_set(source_id);
    if (!source_set) throw new Error(`Prompt set "${source_id}" not found`);

    const new_set = await this.create_prompt_set({
      name,
      description: source_set.description,
      cloned_from: source_id,
    });

    const prompts = await conn.getRepository(Prompt).find({
      where: { prompt_set_id: source_id },
      relations: ['sections'],
    });

    const prompt_repo = conn.getRepository(Prompt);
    const section_repo = conn.getRepository(PromptSection);

    for (const prompt of prompts) {
      const new_prompt = await prompt_repo.save(
        prompt_repo.create({
          prompt_set_id: new_set.id,
          prompt_name: prompt.prompt_name,
          prompt_type_id: prompt.prompt_type_id,
          updated_at: new Date(),
        })
      );

      if (prompt.sections) {
        for (const section of prompt.sections) {
          await section_repo.save(
            section_repo.create({
              prompt_id: new_prompt.id,
              title: section.title,
              description: section.description,
              content: section.content,
              sort_order: section.sort_order,
            })
          );
        }
      }
    }

    return new_set;
  }

  async set_default_prompt_set(id: string): Promise<void> {
    const conn = get_connection();
    const repo = conn.getRepository(PromptSet);
    await repo.update({}, { is_default: false });
    await repo.update(id, { is_default: true });
  }

  async get_default_prompt_set(): Promise<PromptSet | undefined> {
    const repo = get_connection().getRepository(PromptSet);
    return repo.findOne({ where: { is_default: true } });
  }

  // ── Prompts ──

  async list_prompts(prompt_set_id: string): Promise<Prompt[]> {
    const repo = get_connection().getRepository(Prompt);
    return repo.find({
      where: { prompt_set_id },
      relations: ['sections', 'prompt_type'],
      order: { prompt_name: 'ASC' },
    });
  }

  async get_prompt(prompt_set_id: string, prompt_name: string): Promise<Prompt | undefined> {
    const repo = get_connection().getRepository(Prompt);
    return repo.findOne({
      where: { prompt_set_id, prompt_name },
      relations: ['sections', 'prompt_type'],
    });
  }

  async get_prompt_by_id(id: string): Promise<Prompt | undefined> {
    const repo = get_connection().getRepository(Prompt);
    return repo.findOne({
      where: { id },
      relations: ['sections', 'prompt_type'],
    });
  }

  async create_prompt(
    prompt_set_id: string,
    prompt_name: string,
    sections: { title: string; description?: string | null; content: string; sort_order: number }[],
    prompt_type_id?: number
  ): Promise<Prompt> {
    const conn = get_connection();
    const prompt_repo = conn.getRepository(Prompt);
    const section_repo = conn.getRepository(PromptSection);

    const prompt = await prompt_repo.save(
      prompt_repo.create({
        prompt_set_id,
        prompt_name,
        prompt_type_id: prompt_type_id ?? 1,
        updated_at: new Date(),
      })
    );

    for (const s of sections) {
      await section_repo.save(
        section_repo.create({
          prompt_id: prompt.id,
          title: s.title,
          description: s.description || null,
          content: s.content,
          sort_order: s.sort_order,
        })
      );
    }

    return (await prompt_repo.findOne({
      where: { id: prompt.id },
      relations: ['sections', 'prompt_type'],
    }))!;
  }

  async update_prompt(
    id: string,
    sections: { title: string; description?: string | null; content: string; sort_order: number }[],
    prompt_type_id?: number
  ): Promise<Prompt> {
    const conn = get_connection();
    const prompt_repo = conn.getRepository(Prompt);
    const section_repo = conn.getRepository(PromptSection);

    const prompt = await prompt_repo.findOne({
      where: { id },
      relations: ['sections'],
    });
    if (!prompt) throw new Error(`Prompt "${id}" not found`);

    // Save version before updating (snapshot current sections)
    if (prompt.sections && prompt.sections.length > 0) {
      await this.create_version(prompt.id, prompt.sections);
    }

    await section_repo.delete({ prompt_id: prompt.id });
    prompt.updated_at = new Date();
    if (prompt_type_id !== undefined) {
      prompt.prompt_type_id = prompt_type_id;
    }
    await prompt_repo.save(prompt);

    for (const s of sections) {
      await section_repo.save(
        section_repo.create({
          prompt_id: prompt.id,
          title: s.title,
          description: s.description || null,
          content: s.content,
          sort_order: s.sort_order,
        })
      );
    }

    return (await prompt_repo.findOne({
      where: { id: prompt.id },
      relations: ['sections', 'prompt_type'],
    }))!;
  }

  /** @deprecated Use create_prompt + update_prompt instead */
  async save_prompt(
    prompt_set_id: string,
    prompt_name: string,
    sections: { title: string; description?: string | null; content: string; sort_order: number }[],
    prompt_type_id?: number
  ): Promise<Prompt> {
    const existing = await this.get_prompt(prompt_set_id, prompt_name);
    if (existing) {
      return this.update_prompt(existing.id, sections, prompt_type_id);
    }
    return this.create_prompt(prompt_set_id, prompt_name, sections, prompt_type_id);
  }

  async delete_prompt_by_id(id: string): Promise<void> {
    const conn = get_connection();
    await conn.getRepository(Prompt).delete(id);
  }

  async delete_prompt(prompt_set_id: string, prompt_name: string): Promise<void> {
    const conn = get_connection();
    await conn.getRepository(Prompt).delete({ prompt_set_id, prompt_name });
  }

  // ── Versions ──

  async create_version(
    prompt_id: string,
    sections: PromptSection[]
  ): Promise<PromptVersion> {
    const conn = get_connection();
    const version_repo = conn.getRepository(PromptVersion);
    const vs_repo = conn.getRepository(PromptVersionSection);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const version = await version_repo.save(
      version_repo.create({ prompt_id, timestamp })
    );

    const sorted = [...sections].sort((a, b) => a.sort_order - b.sort_order);
    for (const s of sorted) {
      await vs_repo.save(
        vs_repo.create({
          prompt_version_id: version.id,
          title: s.title,
          content: s.content,
          sort_order: s.sort_order,
        })
      );
    }

    return (await version_repo.findOne({
      where: { id: version.id },
      relations: ['sections'],
    }))!;
  }

  async list_versions_by_id(prompt_id: string): Promise<PromptVersion[]> {
    const repo = get_connection().getRepository(PromptVersion);
    return repo.find({
      where: { prompt_id },
      relations: ['sections'],
      order: { created_at: 'DESC' },
    });
  }

  async list_versions(prompt_set_id: string, prompt_name: string): Promise<PromptVersion[]> {
    const prompt = await this.get_prompt(prompt_set_id, prompt_name);
    if (!prompt) return [];
    return this.list_versions_by_id(prompt.id);
  }

  async get_version(id: string): Promise<PromptVersion | undefined> {
    const repo = get_connection().getRepository(PromptVersion);
    return repo.findOne({ where: { id }, relations: ['prompt', 'sections'] });
  }

  async revert_to_version(id: string): Promise<Prompt> {
    const version = await this.get_version(id);
    if (!version) throw new Error(`Version ${id} not found`);

    const sections_array = (version.sections || [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(s => ({
        title: s.title,
        content: s.content || '',
        sort_order: s.sort_order,
      }));

    return this.save_prompt(
      version.prompt.prompt_set_id,
      version.prompt.prompt_name,
      sections_array
    );
  }

  // ── Prompt Assembly ──

  async get_prompt_data(prompt_set_id: string, prompt_name: string): Promise<PromptData> {
    const prompt = await this.get_prompt(prompt_set_id, prompt_name);
    if (!prompt) throw new Error(`Prompt "${prompt_name}" not found in set "${prompt_set_id}"`);

    const sorted_sections = (prompt.sections || []).sort((a, b) => a.sort_order - b.sort_order);
    const sections: Record<string, string> = {};
    for (const s of sorted_sections) {
      sections[s.title] = s.content || '';
    }

    return { sections };
  }

  /**
   * Load all prompts of a given type from a prompt set and merge their sections into one PromptData.
   * Prompts with NULL type are treated as Assessment (type 1).
   */
  async get_prompts_by_type(prompt_set_id: string, prompt_type_id: number): Promise<PromptData> {
    const repo = get_connection().getRepository(Prompt);

    let prompts: Prompt[];
    if (prompt_type_id === 1) {
      // Include both explicit type 1 and NULL (legacy prompts default to Assessment)
      prompts = await repo.createQueryBuilder('p')
        .leftJoinAndSelect('p.sections', 'sections')
        .where('p.prompt_set_id = :prompt_set_id', { prompt_set_id })
        .andWhere('(p.prompt_type_id = :type_id OR p.prompt_type_id IS NULL)', { type_id: prompt_type_id })
        .orderBy('p.prompt_name', 'ASC')
        .addOrderBy('sections.sort_order', 'ASC')
        .getMany();
    } else {
      prompts = await repo.find({
        where: { prompt_set_id, prompt_type_id },
        relations: ['sections'],
        order: { prompt_name: 'ASC' },
      });
    }

    if (prompts.length === 0) {
      throw new Error(`No prompts of type ${prompt_type_id} found in set "${prompt_set_id}"`);
    }

    const sections: Record<string, string> = {};
    const multiple = prompts.length > 1;

    for (const prompt of prompts) {
      const sorted = (prompt.sections || []).sort((a, b) => a.sort_order - b.sort_order);
      for (const s of sorted) {
        const key = multiple ? `[${prompt.prompt_name}] ${s.title}` : s.title;
        sections[key] = s.content || '';
      }
    }

    return { sections };
  }
}

export const prompt_service = new PromptService();
