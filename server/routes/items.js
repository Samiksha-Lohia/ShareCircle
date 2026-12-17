import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createItem,
  deleteItem,
  getItemById,
  listCommunityItems,
  listMyItems,
  updateItem,
} from '../services/itemService.js';
import { joinQueue, leaveQueue } from '../services/queueService.js';

const router = Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { items, completedShares } = await listCommunityItems(req.user, {
      search: req.query.search,
      category: req.query.category,
    });
    res.json({ items, completedShares });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', async (req, res, next) => {
  try {
    const items = await listMyItems(req.user);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const item = await getItemById(req.user, req.params.id);
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const item = await createItem(req.user, req.body);
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const item = await updateItem(req.user, req.params.id, req.body);
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await deleteItem(req.user, req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/queue', async (req, res, next) => {
  try {
    const result = await joinQueue(req.user, req.params.id);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/queue', async (req, res, next) => {
  try {
    const result = await leaveQueue(req.user, req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
