import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  addToCart,
  getCart,
  removeFromCart,
  sendCart,
} from '../services/cartService.js';

const router = Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const items = await getCart(req.user);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const cartItem = await addToCart(req.user, req.body?.itemId);
    res.status(201).json({ cartItem });
  } catch (err) {
    next(err);
  }
});

router.post('/send', async (req, res, next) => {
  try {
    const result = await sendCart(req.user, req.body || {});
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/:itemId', async (req, res, next) => {
  try {
    const result = await removeFromCart(req.user, req.params.itemId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
