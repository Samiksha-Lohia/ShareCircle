import mongoose from 'mongoose';
import Request from '../models/Request.js';
import Review from '../models/Review.js';
import { toISTDateString } from '../utils/date.js';

/**
 * Computes trust summaries (averageRating, reviewCount, completedLoans, onTimeReturnPct, isNew)
 * for a list of userIds in batch.
 */
export async function getTrustSummaries(userIds) {
  const uniqueIds = [
    ...new Set(
      userIds
        .filter(Boolean)
        .map((id) => id.toString())
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
    ),
  ];

  const result = new Map();
  for (const id of uniqueIds) {
    result.set(id, {
      averageRating: null,
      reviewCount: 0,
      completedLoans: 0,
      onTimeReturnPct: null,
      isNew: true,
    });
  }
  if (uniqueIds.length === 0) return result;

  const objectIds = uniqueIds.map((id) => new mongoose.Types.ObjectId(id));

  const [reviewAgg, completedReqs] = await Promise.all([
    Review.aggregate([
      { $match: { revieweeId: { $in: objectIds } } },
      {
        $group: {
          _id: '$revieweeId',
          avgStars: { $avg: '$stars' },
          count: { $sum: 1 },
        },
      },
    ]),
    Request.find({
      status: 'COMPLETED',
      $or: [
        { ownerId: { $in: objectIds } },
        { borrowerId: { $in: objectIds } },
      ],
    }).select('ownerId borrowerId returnedAt endDate'),
  ]);

  for (const row of reviewAgg) {
    const key = row._id.toString();
    const entry = result.get(key);
    if (entry) {
      entry.averageRating = Math.round(row.avgStars * 10) / 10;
      entry.reviewCount = row.count;
      entry.isNew = false;
    }
  }

  const borrowStats = new Map();
  for (const req of completedReqs) {
    const ownerKey = req.ownerId.toString();
    const borrowerKey = req.borrowerId.toString();

    if (result.has(ownerKey)) {
      const e = result.get(ownerKey);
      e.completedLoans += 1;
      e.isNew = false;
    }
    if (result.has(borrowerKey)) {
      const e = result.get(borrowerKey);
      e.completedLoans += 1;
      e.isNew = false;

      if (!borrowStats.has(borrowerKey)) {
        borrowStats.set(borrowerKey, { total: 0, onTime: 0 });
      }
      const bs = borrowStats.get(borrowerKey);
      bs.total += 1;
      if (req.returnedAt && toISTDateString(req.returnedAt) <= req.endDate) {
        bs.onTime += 1;
      }
    }
  }

  for (const [key, bs] of borrowStats.entries()) {
    const entry = result.get(key);
    if (entry && bs.total > 0) {
      entry.onTimeReturnPct = Math.round((bs.onTime / bs.total) * 100);
    }
  }

  return result;
}

export async function getUserTrustSummary(userId) {
  const map = await getTrustSummaries([userId]);
  return (
    map.get(userId.toString()) || {
      averageRating: null,
      reviewCount: 0,
      completedLoans: 0,
      onTimeReturnPct: null,
      isNew: true,
    }
  );
}
