import mongoose from 'mongoose';
import Request from '../models/Request.js';
import Review from '../models/Review.js';
import { createHttpError } from '../utils/validators.js';
import { getUserTrustSummary } from './trustService.js';

export async function createReview(user, { requestId, stars, comment = '' }) {
  if (!requestId || !mongoose.Types.ObjectId.isValid(requestId)) {
    throw createHttpError(400, 'Invalid request ID');
  }

  const parsedStars = Number(stars);
  if (!Number.isInteger(parsedStars) || parsedStars < 1 || parsedStars > 5) {
    throw createHttpError(400, 'Rating must be between 1 and 5 stars');
  }

  const reqDoc = await Request.findOne({
    _id: requestId,
    communityCode: user.communityCode,
  });

  if (!reqDoc) {
    throw createHttpError(404, 'Request not found');
  }

  const userId = user._id.toString();
  const isOwner = reqDoc.ownerId.toString() === userId;
  const isBorrower = reqDoc.borrowerId.toString() === userId;

  if (!isOwner && !isBorrower) {
    throw createHttpError(403, 'Only the two parties of this request can leave a review');
  }

  if (reqDoc.status !== 'COMPLETED') {
    throw createHttpError(409, 'Reviews can only be submitted after the loan is completed');
  }

  const revieweeId = isOwner ? reqDoc.borrowerId : reqDoc.ownerId;

  try {
    const review = await Review.create({
      requestId: reqDoc._id,
      reviewerId: user._id,
      revieweeId,
      communityCode: user.communityCode,
      stars: parsedStars,
      comment: typeof comment === 'string' ? comment.trim() : '',
    });
    return review;
  } catch (err) {
    if (err.code === 11000) {
      throw createHttpError(409, 'You have already reviewed this transaction');
    }
    throw err;
  }
}

export async function getMyProfileTrustAndReviews(user) {
  const [trust, reviews] = await Promise.all([
    getUserTrustSummary(user._id),
    Review.find({ revieweeId: user._id })
      .populate('reviewerId', 'name')
      .populate({
        path: 'requestId',
        select: 'itemId startDate endDate',
        populate: { path: 'itemId', select: 'name' },
      })
      .sort({ createdAt: -1 }),
  ]);

  return { trust, reviews };
}
