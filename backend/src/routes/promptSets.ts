import { Router } from 'express';
import { prompt_service } from '../services/promptService';

const router = Router();

// GET /api/prompt-sets — List all prompt sets
router.get('/', async (_req, res, next) => {
  try {
    const sets = await prompt_service.list_prompt_sets();
    res.json(sets);
  } catch (err) {
    next(err);
  }
});

// GET /api/prompt-sets/default — Get the default set
router.get('/default', async (_req, res, next) => {
  try {
    const set = await prompt_service.get_default_prompt_set();
    if (!set) return res.status(404).json({ error: 'No default prompt set configured' });
    res.json(set);
  } catch (err) {
    next(err);
  }
});

// GET /api/prompt-sets/:slug — Get a specific set
router.get('/:slug', async (req, res, next) => {
  try {
    const set = await prompt_service.get_prompt_set(req.params.slug);
    if (!set) return res.status(404).json({ error: 'Prompt set not found' });
    res.json(set);
  } catch (err) {
    next(err);
  }
});

// POST /api/prompt-sets — Create a new set
router.post('/', async (req, res, next) => {
  try {
    const slug = req.body.slug;
    const display_name = req.body.displayName || req.body.display_name;
    const description = req.body.description;
    if (!slug || !display_name) {
      return res.status(400).json({ error: 'slug and displayName are required' });
    }
    const set = await prompt_service.create_prompt_set({ slug, display_name, description });
    res.status(201).json(set);
  } catch (err) {
    next(err);
  }
});

// PUT /api/prompt-sets/:slug — Update a set
router.put('/:slug', async (req, res, next) => {
  try {
    const set = await prompt_service.update_prompt_set(req.params.slug, req.body);
    res.json(set);
  } catch (err) {
    next(err);
  }
});

// POST /api/prompt-sets/:slug/clone — Clone a set
router.post('/:slug/clone', async (req, res, next) => {
  try {
    const new_slug = req.body.newSlug || req.body.new_slug;
    const display_name = req.body.displayName || req.body.display_name;
    if (!new_slug || !display_name) {
      return res.status(400).json({ error: 'newSlug and displayName are required' });
    }
    const set = await prompt_service.clone_prompt_set(req.params.slug, new_slug, display_name);
    res.status(201).json(set);
  } catch (err) {
    next(err);
  }
});

// PUT /api/prompt-sets/:slug/default — Set as default
router.put('/:slug/default', async (req, res, next) => {
  try {
    await prompt_service.set_default_prompt_set(req.params.slug);
    res.json({ status: 'ok' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/prompt-sets/:slug — Delete a set
router.delete('/:slug', async (req, res, next) => {
  try {
    await prompt_service.delete_prompt_set(req.params.slug);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
