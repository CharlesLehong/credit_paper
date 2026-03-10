import { Router } from 'express';
import { promptService } from '../services/promptService';

const router = Router();

// GET /api/prompt-sets — List all prompt sets
router.get('/', async (_req, res, next) => {
  try {
    const sets = await promptService.listPromptSets();
    res.json(sets);
  } catch (err) {
    next(err);
  }
});

// GET /api/prompt-sets/default — Get the default set
router.get('/default', async (_req, res, next) => {
  try {
    const set = await promptService.getDefaultPromptSet();
    if (!set) return res.status(404).json({ error: 'No default prompt set configured' });
    res.json(set);
  } catch (err) {
    next(err);
  }
});

// GET /api/prompt-sets/:slug — Get a specific set
router.get('/:slug', async (req, res, next) => {
  try {
    const set = await promptService.getPromptSet(req.params.slug);
    if (!set) return res.status(404).json({ error: 'Prompt set not found' });
    res.json(set);
  } catch (err) {
    next(err);
  }
});

// POST /api/prompt-sets — Create a new set
router.post('/', async (req, res, next) => {
  try {
    const { slug, displayName, description } = req.body;
    if (!slug || !displayName) {
      return res.status(400).json({ error: 'slug and displayName are required' });
    }
    const set = await promptService.createPromptSet({ slug, displayName, description });
    res.status(201).json(set);
  } catch (err) {
    next(err);
  }
});

// PUT /api/prompt-sets/:slug — Update a set
router.put('/:slug', async (req, res, next) => {
  try {
    const set = await promptService.updatePromptSet(req.params.slug, req.body);
    res.json(set);
  } catch (err) {
    next(err);
  }
});

// POST /api/prompt-sets/:slug/clone — Clone a set
router.post('/:slug/clone', async (req, res, next) => {
  try {
    const { newSlug, displayName } = req.body;
    if (!newSlug || !displayName) {
      return res.status(400).json({ error: 'newSlug and displayName are required' });
    }
    const set = await promptService.clonePromptSet(req.params.slug, newSlug, displayName);
    res.status(201).json(set);
  } catch (err) {
    next(err);
  }
});

// PUT /api/prompt-sets/:slug/default — Set as default
router.put('/:slug/default', async (req, res, next) => {
  try {
    await promptService.setDefaultPromptSet(req.params.slug);
    res.json({ status: 'ok' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/prompt-sets/:slug — Delete a set
router.delete('/:slug', async (req, res, next) => {
  try {
    await promptService.deletePromptSet(req.params.slug);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
