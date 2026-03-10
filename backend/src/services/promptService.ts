import { getConnection } from '../config/database';
import { PromptSet } from '../entities/PromptSet';
import { Prompt } from '../entities/Prompt';
import { PromptVersion } from '../entities/PromptVersion';
import { PromptData } from '../core/promptBuilder';
import logger from '../utils/logging';

export class PromptService {
  // ── Prompt Sets ──

  async listPromptSets(): Promise<PromptSet[]> {
    const repo = getConnection().getRepository(PromptSet);
    return repo.find({ order: { createdAt: 'DESC' } });
  }

  async getPromptSet(slug: string): Promise<PromptSet | undefined> {
    const repo = getConnection().getRepository(PromptSet);
    return repo.findOne({ where: { slug } });
  }

  async createPromptSet(data: Partial<PromptSet>): Promise<PromptSet> {
    const repo = getConnection().getRepository(PromptSet);
    const set = repo.create(data);
    return repo.save(set);
  }

  async updatePromptSet(slug: string, data: Partial<PromptSet>): Promise<PromptSet> {
    const repo = getConnection().getRepository(PromptSet);
    await repo.update(slug, data);
    return (await repo.findOne({ where: { slug } }))!;
  }

  async deletePromptSet(slug: string): Promise<void> {
    const conn = getConnection();
    // Delete associated prompts and versions first
    await conn.getRepository(PromptVersion).delete({ promptSet: slug });
    await conn.getRepository(Prompt).delete({ promptSet: slug });
    await conn.getRepository(PromptSet).delete(slug);
  }

  async clonePromptSet(sourceSlug: string, newSlug: string, displayName: string): Promise<PromptSet> {
    const conn = getConnection();
    const sourceSet = await this.getPromptSet(sourceSlug);
    if (!sourceSet) throw new Error(`Prompt set "${sourceSlug}" not found`);

    // Create new set
    const newSet = await this.createPromptSet({
      slug: newSlug,
      displayName,
      description: sourceSet.description,
      clonedFrom: sourceSlug,
    });

    // Clone all prompts
    const prompts = await conn.getRepository(Prompt).find({ where: { promptSet: sourceSlug } });
    for (const prompt of prompts) {
      await conn.getRepository(Prompt).save(
        conn.getRepository(Prompt).create({
          promptSet: newSlug,
          promptName: prompt.promptName,
          metadata: prompt.metadata,
          sections: prompt.sections,
        })
      );
    }

    return newSet;
  }

  async setDefaultPromptSet(slug: string): Promise<void> {
    const conn = getConnection();
    const repo = conn.getRepository(PromptSet);
    // Clear all defaults
    await repo.update({}, { isDefault: false });
    // Set new default
    await repo.update(slug, { isDefault: true });
  }

  async getDefaultPromptSet(): Promise<PromptSet | undefined> {
    const repo = getConnection().getRepository(PromptSet);
    return repo.findOne({ where: { isDefault: true } });
  }

  // ── Prompts ──

  async listPrompts(promptSet: string): Promise<Prompt[]> {
    const repo = getConnection().getRepository(Prompt);
    return repo.find({ where: { promptSet }, order: { promptName: 'ASC' } });
  }

  async getPrompt(promptSet: string, promptName: string): Promise<Prompt | undefined> {
    const repo = getConnection().getRepository(Prompt);
    return repo.findOne({ where: { promptSet, promptName } });
  }

  async savePrompt(
    promptSet: string,
    promptName: string,
    metadata: Record<string, any>,
    sections: Record<string, string>
  ): Promise<Prompt> {
    const repo = getConnection().getRepository(Prompt);
    let prompt = await repo.findOne({ where: { promptSet, promptName } });

    // Save version before updating
    if (prompt) {
      await this.createVersion(promptSet, promptName, prompt.metadata || {}, prompt.sections || {});
    }

    if (prompt) {
      prompt.metadata = metadata;
      prompt.sections = sections;
      prompt.updatedAt = new Date();
      return repo.save(prompt);
    } else {
      prompt = repo.create({ promptSet, promptName, metadata, sections, updatedAt: new Date() });
      return repo.save(prompt);
    }
  }

  async deletePrompt(promptSet: string, promptName: string): Promise<void> {
    const conn = getConnection();
    await conn.getRepository(PromptVersion).delete({ promptSet, promptName });
    await conn.getRepository(Prompt).delete({ promptSet, promptName });
  }

  // ── Versions ──

  async createVersion(
    promptSet: string,
    promptName: string,
    metadata: Record<string, any>,
    sections: Record<string, string>
  ): Promise<PromptVersion> {
    const repo = getConnection().getRepository(PromptVersion);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const version = repo.create({ promptSet, promptName, timestamp, metadata, sections });
    return repo.save(version);
  }

  async listVersions(promptSet: string, promptName: string): Promise<PromptVersion[]> {
    const repo = getConnection().getRepository(PromptVersion);
    return repo.find({
      where: { promptSet, promptName },
      order: { createdAt: 'DESC' },
    });
  }

  async getVersion(id: number): Promise<PromptVersion | undefined> {
    const repo = getConnection().getRepository(PromptVersion);
    return repo.findOne({ where: { id } });
  }

  async revertToVersion(id: number): Promise<Prompt> {
    const version = await this.getVersion(id);
    if (!version) throw new Error(`Version ${id} not found`);

    return this.savePrompt(
      version.promptSet,
      version.promptName,
      version.metadata || {},
      version.sections || {}
    );
  }

  // ── Prompt Assembly ──

  async getPromptData(promptSet: string, promptName: string): Promise<PromptData> {
    const prompt = await this.getPrompt(promptSet, promptName);
    if (!prompt) throw new Error(`Prompt "${promptName}" not found in set "${promptSet}"`);

    return {
      metadata: prompt.metadata || {},
      sections: prompt.sections || {},
    };
  }
}

export const promptService = new PromptService();
