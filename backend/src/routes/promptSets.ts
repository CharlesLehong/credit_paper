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

// GET /api/prompt-sets/:id — Get a specific set
router.get('/:id', async (req, res, next) => {
  try {
    const set = await prompt_service.get_prompt_set(req.params.id);
    if (!set) return res.status(404).json({ error: 'Prompt set not found' });
    res.json(set);
  } catch (err) {
    next(err);
  }
});

// POST /api/prompt-sets — Create a new set
router.post('/', async (req, res, next) => {
  try {
    const name = req.body.name || req.body.displayName || req.body.display_name;
    const description = req.body.description;
    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }
    const set = await prompt_service.create_prompt_set({ name, description });
    res.status(201).json(set);
  } catch (err) {
    next(err);
  }
});

// PUT /api/prompt-sets/:id — Update a set
router.put('/:id', async (req, res, next) => {
  try {
    const set = await prompt_service.update_prompt_set(req.params.id, req.body);
    res.json(set);
  } catch (err) {
    next(err);
  }
});

// POST /api/prompt-sets/:id/clone — Clone a set
router.post('/:id/clone', async (req, res, next) => {
  try {
    const name = req.body.name || req.body.displayName || req.body.display_name;
    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }
    const set = await prompt_service.clone_prompt_set(req.params.id, name);
    res.status(201).json(set);
  } catch (err) {
    next(err);
  }
});

// PUT /api/prompt-sets/:id/default — Set as default
router.put('/:id/default', async (req, res, next) => {
  try {
    await prompt_service.set_default_prompt_set(req.params.id);
    res.json({ status: 'ok' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/prompt-sets/:id — Delete a set
router.delete('/:id', async (req, res, next) => {
  try {
    await prompt_service.delete_prompt_set(req.params.id);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
