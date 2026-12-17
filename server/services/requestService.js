import mongoose from 'mongoose';
import Item from '../models/Item.js';
import QueueEntry from '../models/QueueEntry.js';
import Request, { REQUEST_STATUSES } from '../models/Request.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import {
  getInclusiveDays,
  getTodayIST,
  isRequestOverdue,
  isValidDateString,
  toISTDateString,
} from '../utils/date.js';
import { createHttpError } from '../utils/validators.js';
import { offerNext, processExpiredOffers } from './queueService.js';
import { getTrustSummaries } from './trustService.js';

const CONTACT_VISIBLE_STATUSES = new Set([
  'APPROVED',
  'BORROWED',
  'RETURN_SENT',
  'COMPLETED',
  'DISPUTED',
]);

// Map of currentStatus -> targetStatus -> allowed roles
const TRANSITIONS = {
  PENDING: {
    APPROVED: ['owner'],
    REJECTED: ['owner'],
    CANCELLED: ['borrower'],
  },
  APPROVED: {
    CANCELLED: ['owner', 'borrower'],
    BORROWED: ['owner'],
  },
  BORROWED: {
    RETURN_SENT: ['borrower'],
    DISPUTED: ['owner'],
  },
  RETURN_SENT: {
    COMPLETED: ['owner'],
    DISPUTED: ['owner'],
  },
  DISPUTED: {
    COMPLETED: ['owner'],
  },
};

export async function withItemLock(itemId, fn) {
  const now = new Date();
  const lockExpiry = new Date(now.getTime() + 10000);
  const lockedItem = await Item.findOneAndUpdate(
    {
      _id: itemId,
      $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
    },
    { $set: { lockedUntil: lockExpiry } },
    { new: true }
  );

  if (!lockedItem) {
    throw createHttpError(409, 'Item is currently busy, please try again');
  }

  try {
    return await fn(lockedItem);
  } finally {
    await Item.updateOne({ _id: itemId }, { $set: { lockedUntil: null } });
  }
}

function sanitizeParty(party, showContact) {
  if (!party || typeof party !== 'object') return party;
  const base = { _id: party._id, name: party.name };
  if (showContact) {
    base.email = party.email;
    base.phone = party.phone;
  }
  return base;
}

function formatRequest(reqDoc, today = getTodayIST()) {
  const obj = typeof reqDoc.toObject === 'function' ? reqDoc.toObject() : { ...reqDoc };
  const showContact = CONTACT_VISIBLE_STATUSES.has(obj.status);
  obj.ownerId = sanitizeParty(obj.ownerId, showContact);
  obj.borrowerId = sanitizeParty(obj.borrowerId, showContact);
  obj.isOverdue = isRequestOverdue(obj, today);
  return obj;
}

export async function createRequest(user, { itemId, startDate, endDate, message = '', kitId = null, fromQueueOfferId = null }) {
  if (!itemId || !mongoose.Types.ObjectId.isValid(itemId)) {
    throw createHttpError(400, 'Invalid item ID');
  }

  const item = await Item.findOne({
    _id: itemId,
    communityCode: user.communityCode,
  });

  if (!item) {
    throw createHttpError(404, 'Item not found');
  }

  if (!item.isActive) {
    throw createHttpError(409, 'This item is no longer active');
  }

  if (item.ownerId.toString() === user._id.toString()) {
    throw createHttpError(400, 'You cannot request your own item');
  }

  const liveOffer = await QueueEntry.findOne({
    itemId: item._id,
    status: 'OFFERED',
    isOpen: true,
    offerExpiresAt: { $gt: new Date() },
  });
  if (
    liveOffer &&
    (!fromQueueOfferId || liveOffer._id.toString() !== fromQueueOfferId.toString())
  ) {
    throw createHttpError(409, 'This item is reserved for someone in the queue');
  }

  const today = getTodayIST();

  const overdueLoan = await Request.findOne({
    borrowerId: user._id,
    communityCode: user.communityCode,
    status: 'BORROWED',
    endDate: { $lt: today },
  });
  if (overdueLoan) {
    throw createHttpError(
      409,
      'You cannot create new requests while you have an overdue loan'
    );
  }

  if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
    throw createHttpError(400, 'Valid startDate and endDate (YYYY-MM-DD) are required');
  }

  if (startDate < today) {
    throw createHttpError(400, 'Start date cannot be in the past');
  }

  if (endDate < startDate) {
    throw createHttpError(400, 'End date must be on or after start date');
  }

  const days = getInclusiveDays(startDate, endDate);
  if (days > item.maxDays) {
    throw createHttpError(
      400,
      `Borrow duration (${days} days) exceeds the item limit of ${item.maxDays} days`
    );
  }

  try {
    const created = await Request.create({
      itemId: item._id,
      ownerId: item.ownerId,
      borrowerId: user._id,
      communityCode: user.communityCode,
      kitId: kitId || null,
      startDate,
      endDate,
      message: typeof message === 'string' ? message.trim() : '',
      status: 'PENDING',
      isPending: true,
    });

    await created.populate([
      { path: 'itemId', select: 'name category condition location maxDays isActive' },
      { path: 'ownerId', select: 'name email phone' },
      { path: 'borrowerId', select: 'name email phone' },
    ]);

    return formatRequest(created, today);
  } catch (err) {
    if (err.code === 11000) {
      throw createHttpError(409, 'You already requested this');
    }
    throw err;
  }
}

export async function listIncomingRequests(user) {
  await processExpiredOffers();
  const today = getTodayIST();
  const requests = await Request.find({
    ownerId: user._id,
    communityCode: user.communityCode,
  })
    .populate('itemId', 'name category condition location maxDays isActive')
    .populate('ownerId', 'name email phone')
    .populate('borrowerId', 'name email phone')
    .sort({ createdAt: -1 });

  const borrowerIds = requests.map((r) => r.borrowerId?._id || r.borrowerId);
  const completedIds = requests.filter((r) => r.status === 'COMPLETED').map((r) => r._id);

  const [trustMap, myReviews] = await Promise.all([
    getTrustSummaries(borrowerIds),
    completedIds.length > 0
      ? Review.find({ requestId: { $in: completedIds }, reviewerId: user._id }).select('requestId')
      : [],
  ]);

  const reviewedSet = new Set(myReviews.map((rv) => rv.requestId.toString()));

  return requests.map((r) => {
    const formatted = formatRequest(r, today);
    const bId = formatted.borrowerId?._id?.toString();
    if (bId && trustMap.has(bId)) {
      formatted.borrowerTrust = trustMap.get(bId);
    }
    formatted.hasReviewed = reviewedSet.has(formatted._id.toString());
    return formatted;
  });
}

export async function listMyBorrowings(user) {
  await processExpiredOffers();
  const today = getTodayIST();
  const requests = await Request.find({
    borrowerId: user._id,
    communityCode: user.communityCode,
  })
    .populate('itemId', 'name category condition location maxDays isActive')
    .populate('ownerId', 'name email phone')
    .populate('borrowerId', 'name email phone')
    .sort({ createdAt: -1 });

  const completedIds = requests.filter((r) => r.status === 'COMPLETED').map((r) => r._id);
  const myReviews =
    completedIds.length > 0
      ? await Review.find({ requestId: { $in: completedIds }, reviewerId: user._id }).select('requestId')
      : [];
  const reviewedSet = new Set(myReviews.map((rv) => rv.requestId.toString()));

  return requests.map((r) => {
    const formatted = formatRequest(r, today);
    formatted.hasReviewed = reviewedSet.has(formatted._id.toString());
    return formatted;
  });
}

export async function transitionRequestStatus(user, requestId, targetStatus) {
  if (!mongoose.Types.ObjectId.isValid(requestId)) {
    throw createHttpError(400, 'Invalid request ID');
  }

  if (!REQUEST_STATUSES.includes(targetStatus)) {
    throw createHttpError(409, 'Invalid status transition');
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
    throw createHttpError(403, 'Forbidden');
  }

  const role = isOwner ? 'owner' : 'borrower';
  const currentStatus = reqDoc.status;
  const allowedRoles = TRANSITIONS[currentStatus]?.[targetStatus];

  if (!allowedRoles) {
    throw createHttpError(409, `Cannot change status from ${currentStatus} to ${targetStatus}`);
  }

  if (!allowedRoles.includes(role)) {
    throw createHttpError(403, 'You are not allowed to perform this action');
  }

  const today = getTodayIST();

  if (currentStatus === 'BORROWED' && targetStatus === 'DISPUTED') {
    if (today <= reqDoc.endDate) {
      throw createHttpError(409, 'Cannot report not returned before the due date');
    }
  }

  const applyTransition = async () => {
    if (currentStatus === 'PENDING' && targetStatus === 'APPROVED') {
      const conflict = await Request.findOne({
        _id: { $ne: reqDoc._id },
        itemId: reqDoc.itemId,
        status: { $in: ['APPROVED', 'BORROWED', 'RETURN_SENT', 'DISPUTED'] },
        startDate: { $lte: reqDoc.endDate },
        endDate: { $gte: reqDoc.startDate },
      });
      if (conflict) {
        throw createHttpError(409, 'Dates overlap with another approved or active booking');
      }
    }

    if (currentStatus === 'APPROVED' && targetStatus === 'BORROWED') {
      if (today < reqDoc.startDate) {
        throw createHttpError(409, `Cannot hand over before start date (${reqDoc.startDate})`);
      }
      const activeOther = await Request.findOne({
        _id: { $ne: reqDoc._id },
        itemId: reqDoc.itemId,
        status: { $in: ['BORROWED', 'RETURN_SENT', 'DISPUTED'] },
      });
      if (activeOther) {
        throw createHttpError(409, 'Item is still with another borrower or has an unresolved dispute');
      }
    }

    const updateFields = {
      status: targetStatus,
      isPending: false,
    };
    if (targetStatus === 'RETURN_SENT') {
      updateFields.returnedAt = new Date();
    }

    const updated = await Request.findOneAndUpdate(
      { _id: reqDoc._id, status: currentStatus },
      { $set: updateFields },
      { new: true }
    )
      .populate('itemId', 'name category condition location maxDays isActive')
      .populate('ownerId', 'name email phone')
      .populate('borrowerId', 'name email phone');

    if (!updated) {
      throw createHttpError(409, 'Request state has already changed');
    }

    if (targetStatus === 'COMPLETED') {
      await User.updateOne({ _id: reqDoc.ownerId }, { $inc: { karma: 10 } });
      if (reqDoc.returnedAt && toISTDateString(reqDoc.returnedAt) <= reqDoc.endDate) {
        await User.updateOne({ _id: reqDoc.borrowerId }, { $inc: { karma: 5 } });
      }
    }

    if (
      targetStatus === 'COMPLETED' ||
      (currentStatus === 'APPROVED' && targetStatus === 'CANCELLED')
    ) {
      await offerNext(reqDoc.itemId);
    }

    return formatRequest(updated, today);
  };

  if (
    (currentStatus === 'PENDING' && targetStatus === 'APPROVED') ||
    (currentStatus === 'APPROVED' && targetStatus === 'BORROWED')
  ) {
    return withItemLock(reqDoc.itemId, applyTransition);
  }

  return applyTransition();
}

export async function closeRequestsForRemovedItem(itemId) {
  await Request.updateMany(
    { itemId, status: 'PENDING' },
    { $set: { status: 'REJECTED', isPending: false } }
  );
  await Request.updateMany(
    { itemId, status: 'APPROVED' },
    { $set: { status: 'CANCELLED', isPending: false } }
  );
}
