import dotenv from 'dotenv';
dotenv.config({ path: new URL('./.env', import.meta.url) });

import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import CartItem from './models/CartItem.js';
import Item from './models/Item.js';
import QueueEntry from './models/QueueEntry.js';
import Request from './models/Request.js';
import Review from './models/Review.js';
import User from './models/User.js';
import { getTodayIST } from './utils/date.js';

function getDbNameFromUri(uri) {
  if (!uri) return '';
  try {
    const parsed = new URL(uri);
    return parsed.pathname.replace(/^\//, '').split('/')[0];
  } catch {
    return '';
  }
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

async function seed() {
  const uri = process.env.MONGO_URI;
  const dbName = getDbNameFromUri(uri);
  if (dbName !== 'sharecircle') {
    console.error(
      `Refusing to seed: database name in MONGO_URI must be "sharecircle" (got "${dbName || 'none'}").`
    );
    process.exit(1);
  }

  await mongoose.connect(uri, { dbName: 'sharecircle' });
  console.log('Connected to MongoDB (sharecircle)');

  await Promise.all([
    Review.deleteMany({}),
    QueueEntry.deleteMany({}),
    CartItem.deleteMany({}),
    Request.deleteMany({}),
    Item.deleteMany({}),
    User.deleteMany({}),
  ]);
  console.log('Cleared existing collections');

  const passwordHash = await bcrypt.hash('demo123', 10);

  const [aman, riya, sara, dev] = await User.create([
    {
      name: 'Aman Verma',
      email: 'aman@demo.com',
      passwordHash,
      phone: '9876543210',
      communityCode: 'DEMO123',
      karma: 10,
    },
    {
      name: 'Riya Nair',
      email: 'riya@demo.com',
      passwordHash,
      phone: '9876543211',
      communityCode: 'DEMO123',
      karma: 5,
    },
    {
      name: 'Sara Khan',
      email: 'sara@demo.com',
      passwordHash,
      phone: '9876543212',
      communityCode: 'DEMO123',
      karma: 0,
    },
    {
      name: 'Dev Patel',
      email: 'dev@demo.com',
      passwordHash,
      phone: '9876543213',
      communityCode: 'DEMO123',
      karma: 0,
    },
  ]);

  const items = await Item.create([
    {
      ownerId: aman._id,
      communityCode: 'DEMO123',
      name: 'Yonex Badminton Racket',
      category: 'Sports Equipment',
      condition: 'Good',
      imageUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=600&q=80',
      description: 'Lightweight carbon graphite racket with fresh grip.',
      location: 'Hostel 4, Room 112',
      maxDays: 5,
    },
    {
      ownerId: aman._id,
      communityCode: 'DEMO123',
      name: 'Casio fx-991EX Scientific Calculator',
      category: 'Calculators and Stationery',
      condition: 'New',
      imageUrl: 'https://images.unsplash.com/photo-1587145820266-a5951ee6f620?auto=format&fit=crop&w=600&q=80',
      description: 'Approved for university exams.',
      location: 'Hostel 4, Room 112',
      maxDays: 7,
    },
    {
      ownerId: aman._id,
      communityCode: 'DEMO123',
      name: 'Engineering Physics Lab Manual',
      category: 'Books',
      condition: 'Good',
      imageUrl: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=600&q=80',
      description: 'Includes all 12 practicals and viva notes.',
      location: 'Hostel 4, Room 112',
      maxDays: 7,
    },
    {
      ownerId: riya._id,
      communityCode: 'DEMO123',
      name: 'Bosch Cordless Screwdriver Set',
      category: 'Tools',
      condition: 'Good',
      imageUrl: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=600&q=80',
      description: 'Comes with 10 bits and USB charging cable.',
      location: 'Block B, Flat 304',
      maxDays: 4,
    },
    {
      ownerId: riya._id,
      communityCode: 'DEMO123',
      name: 'USB-C to HDMI Adapter',
      category: 'Electronic Accessories',
      condition: 'New',
      imageUrl: 'https://images.unsplash.com/photo-1625895197185-efcec01cffe0?auto=format&fit=crop&w=600&q=80',
      description: 'Supports 4K@60Hz for presentations.',
      location: 'Block B, Flat 304',
      maxDays: 5,
    },
    {
      ownerId: riya._id,
      communityCode: 'DEMO123',
      name: 'Vernier Caliper & Micrometer Kit',
      category: 'Calculators and Stationery',
      condition: 'Good',
      imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
      description: 'Stainless steel precision caliper in hard case.',
      location: 'Block B, Flat 304',
      maxDays: 3,
    },
    {
      ownerId: sara._id,
      communityCode: 'DEMO123',
      name: 'Nivia Football Size 5',
      category: 'Sports Equipment',
      condition: 'Fair',
      imageUrl: 'https://images.unsplash.com/photo-1575361204480-aadea25e6e68?auto=format&fit=crop&w=600&q=80',
      description: 'Well inflated, great for evening turf matches.',
      location: 'Hostel 2, Room 205',
      maxDays: 3,
    },
    {
      ownerId: sara._id,
      communityCode: 'DEMO123',
      name: 'Anker 20000mAh Power Bank',
      category: 'Electronic Accessories',
      condition: 'Good',
      imageUrl: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=600&q=80',
      description: 'Dual USB-A and USB-C fast charging.',
      location: 'Hostel 2, Room 205',
      maxDays: 4,
    },
    {
      ownerId: dev._id,
      communityCode: 'DEMO123',
      name: 'Introduction to Algorithms (CLRS)',
      category: 'Books',
      condition: 'Good',
      imageUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80',
      description: '3rd edition hardcover, clean pages.',
      location: 'Block A, Flat 108',
      maxDays: 10,
    },
    {
      ownerId: dev._id,
      communityCode: 'DEMO123',
      name: 'Foldable Camping Lantern',
      category: 'Other',
      condition: 'New',
      imageUrl: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=600&q=80',
      description: 'Rechargeable LED lantern for night treks or power cuts.',
      location: 'Block A, Flat 108',
      maxDays: 5,
    },
  ]);

  const today = getTodayIST();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  const threeDaysAgo = addDays(today, -3);
  const tomorrow = addDays(today, 1);
  const inTwoDays = addDays(today, 2);

  // 1. Completed loan with reviews (Aman lent Badminton Racket to Riya, returned on time)
  const completedReq = await Request.create({
    itemId: items[0]._id,
    ownerId: aman._id,
    borrowerId: riya._id,
    communityCode: 'DEMO123',
    startDate: threeDaysAgo,
    endDate: yesterday,
    message: 'Need for inter-hostel practice',
    status: 'COMPLETED',
    isPending: false,
    returnedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
  });

  await Review.create([
    {
      requestId: completedReq._id,
      reviewerId: aman._id,
      revieweeId: riya._id,
      communityCode: 'DEMO123',
      stars: 5,
      comment: 'Returned on time and in great shape!',
    },
    {
      requestId: completedReq._id,
      reviewerId: riya._id,
      revieweeId: aman._id,
      communityCode: 'DEMO123',
      stars: 5,
      comment: 'Super smooth handover, great racket.',
    },
  ]);

  // 2. Pending request (Sara requests Aman's Calculator)
  await Request.create({
    itemId: items[1]._id,
    ownerId: aman._id,
    borrowerId: sara._id,
    communityCode: 'DEMO123',
    startDate: today,
    endDate: inTwoDays,
    message: 'Have my calculus quiz tomorrow morning',
    status: 'PENDING',
    isPending: true,
  });

  // 3. Borrowed item with a queue (Riya's Screwdriver borrowed by Aman, Sara is waiting #1)
  await Request.create({
    itemId: items[3]._id,
    ownerId: riya._id,
    borrowerId: aman._id,
    communityCode: 'DEMO123',
    startDate: today,
    endDate: tomorrow,
    message: 'Fixing my desk chair',
    status: 'BORROWED',
    isPending: false,
  });

  await QueueEntry.create({
    itemId: items[3]._id,
    userId: sara._id,
    communityCode: 'DEMO123',
    status: 'WAITING',
    isOpen: true,
  });

  // 4. Overdue loan belonging to Dev (Sara's Power Bank was due yesterday)
  await Request.create({
    itemId: items[7]._id,
    ownerId: sara._id,
    borrowerId: dev._id,
    communityCode: 'DEMO123',
    startDate: threeDaysAgo,
    endDate: yesterday,
    message: 'Travelling for hackathon',
    status: 'BORROWED',
    isPending: false,
  });

  console.log('Seeded DEMO123 with 4 users, 10 items, 4 requests, 2 reviews, and 1 queue entry.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
