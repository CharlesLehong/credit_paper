import { Router } from 'express';
import { prompt_service } from '../services/promptService';
import { assemble_prompt } from '../core/promptBuilder';

const router = Router();

// GET /api/prompts?set=<prompt_set_id> — List prompts in a set
router.get('/', async (req, res, next) => {
  try {
    const prompt_set_id = req.query.set as string;
    if (!prompt_set_id) return res.status(400).json({ error: 'set query parameter is required' });
    const prompts = await prompt_service.list_prompts(prompt_set_id);
    res.json(prompts);
  } catch (err) {
    next(err);
  }
});

// GET /api/prompts/:setId/:name — Get a specific prompt
router.get('/:setId/:name', async (req, res, next) => {
  try {
    const prompt = await prompt_service.get_prompt(req.params.setId, req.params.name);
    if (!prompt) return res.status(404).json({ error: 'Prompt not found' });
    res.json(prompt);
  } catch (err) {
    next(err);
  }
});

// PUT /api/prompts/:setId/:name — Save/update a prompt
router.put('/:setId/:name', async (req, res, next) => {
  try {
    const { sections } = req.body;
    if (!sections || !Array.isArray(sections)) return res.status(400).json({ error: 'sections array is required' });
    const prompt = await prompt_service.save_prompt(
      req.params.setId,
      req.params.name,
      sections
    );
    res.json(prompt);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/prompts/:setId/:name — Delete a prompt
router.delete('/:setId/:name', async (req, res, next) => {
  try {
    await prompt_service.delete_prompt(req.params.setId, req.params.name);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

// GET /api/prompts/:setId/:name/preview — Assembled prompt preview
router.get('/:setId/:name/preview', async (req, res, next) => {
  try {
    const data = await prompt_service.get_prompt_data(req.params.setId, req.params.name);
    const text = assemble_prompt(data);
    res.json({ text, characterCount: text.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/prompts/:setId/:name/versions — List versions
router.get('/:setId/:name/versions', async (req, res, next) => {
  try {
    const versions = await prompt_service.list_versions(req.params.setId, req.params.name);
    res.json(versions);
  } catch (err) {
    next(err);
  }
});

// POST /api/prompts/versions/:id/revert — Revert to a specific version
router.post('/versions/:id/revert', async (req, res, next) => {
  try {
    const prompt = await prompt_service.revert_to_version(req.params.id);
    res.json(prompt);
  } catch (err) {
    next(err);
  }
});

// GET /api/prompts/versions/:id — Get a specific version
router.get('/versions/:id', async (req, res, next) => {
  try {
    const version = await prompt_service.get_version(req.params.id);
    if (!version) return res.status(404).json({ error: 'Version not found' });
    res.json(version);
  } catch (err) {
    next(err);
  }
});

export default router;
