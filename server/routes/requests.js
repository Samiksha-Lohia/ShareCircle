import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createRequest,
  listIncomingRequests,
  listMyBorrowings,
  transitionRequestStatus,
} from '../services/requestService.js';

const router = Router();

router.use(requireAuth);

router.post('/', async (req, res, next) => {
  try {
    const request = await createRequest(req.user, req.body || {});
    res.status(201).json({ request });
  } catch (err) {
    next(err);
  }
});

router.get('/incoming', async (req, res, next) => {
  try {
    const requests = await listIncomingRequests(req.user);
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', async (req, res, next) => {
  try {
    const requests = await listMyBorrowings(req.user);
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const request = await transitionRequestStatus(
      req.user,
      req.params.id,
      req.body?.status
    );
    res.json({ request });
  } catch (err) {
    next(err);
  }
});

export default router;
