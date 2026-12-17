import dotenv from 'dotenv';
dotenv.config({ path: new URL('./.env', import.meta.url) });
import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import itemRoutes from './routes/items.js';
import requestRoutes from './routes/requests.js';
import cartRoutes from './routes/cart.js';
import queueRoutes from './routes/queues.js';
import reviewRoutes from './routes/reviews.js';
import aiRoutes from './routes/ai.js';
import { processExpiredOffers } from './services/queueService.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/queues', queueRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/ai', aiRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: 'Not found' });
});

app.use((err, _req, res, _next) => {
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid ID' });
  }
  const status = err.status || 500;
  const message = err.message || 'Internal server error';
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json({ message });
});

async function start() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is not set in environment');
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not set in environment');
  }

  await mongoose.connect(process.env.MONGO_URI, {
    dbName: 'sharecircle',
  });
  console.log('Connected to MongoDB');

  await processExpiredOffers();
  setInterval(() => {
    processExpiredOffers().catch((err) =>
      console.error('Queue expiry check failed:', err)
    );
  }, 15000);

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
