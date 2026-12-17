import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createReview,
  getMyProfileTrustAndReviews,
} from '../services/reviewService.js';

const router = Router();

router.use(requireAuth);

router.post('/', async (req, res, next) => {
  try {
    const review = await createReview(req.user, req.body || {});
    res.status(201).json({ review });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', async (req, res, next) => {
  try {
    const data = await getMyProfileTrustAndReviews(req.user);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
