import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  acceptOffer,
  declineOffer,
  listMyQueues,
} from '../services/queueService.js';

const router = Router();

router.use(requireAuth);

router.get('/mine', async (req, res, next) => {
  try {
    const entries = await listMyQueues(req.user);
    res.json({ entries });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/accept', async (req, res, next) => {
  try {
    const result = await acceptOffer(req.user, req.params.id, req.body || {});
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/decline', async (req, res, next) => {
  try {
    const result = await declineOffer(req.user, req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
