import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { autofillListing, buildSmartKit } from '../services/ai.js';

const router = Router();

router.use(requireAuth);

router.post('/kit', async (req, res, next) => {
  try {
    const result = await buildSmartKit(req.user, req.body?.prompt);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/listing', async (req, res, next) => {
  try {
    const result = await autofillListing(req.body?.name);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
