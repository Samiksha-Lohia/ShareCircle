import mongoose from 'mongoose';
import Item from '../models/Item.js';
import QueueEntry from '../models/QueueEntry.js';
import Request from '../models/Request.js';
import { getAvailability } from '../utils/availability.js';
import { getTodayIST } from '../utils/date.js';
import { createHttpError } from '../utils/validators.js';
import { createRequest } from './requestService.js';

function getOfferMinutes() {
  const val = Number(process.env.OFFER_MINUTES);
  return Number.isFinite(val) && val > 0 ? val : 2;
}

async function getQueuePosition(itemId, entry) {
  const countAhead = await QueueEntry.countDocuments({
    itemId,
    isOpen: true,
    $or: [
      { joinedAt: { $lt: entry.joinedAt } },
      { joinedAt: entry.joinedAt, _id: { $lt: entry._id } },
    ],
  });
  return countAhead + 1;
}

export async function offerNext(itemId) {
  const item = await Item.findOne({ _id: itemId, isActive: true });
  if (!item) return null;

  const today = getTodayIST();
  const blocking = await Request.findOne({
    itemId,
    $or: [
      { status: { $in: ['BORROWED', 'RETURN_SENT', 'DISPUTED'] } },
      { status: 'APPROVED', startDate: { $lte: today }, endDate: { $gte: today } },
    ],
  });
  if (blocking) return null;

  const existingOffer = await QueueEntry.findOne({
    itemId,
    status: 'OFFERED',
  });
  if (existingOffer) return null;

  const oldestWaiting = await QueueEntry.findOne({
    itemId,
    status: 'WAITING',
    isOpen: true,
  }).sort({ joinedAt: 1, _id: 1 });

  if (!oldestWaiting) return null;

  const offerExpiresAt = new Date(Date.now() + getOfferMinutes() * 60 * 1000);

  try {
    const offered = await QueueEntry.findOneAndUpdate(
      { _id: oldestWaiting._id, status: 'WAITING', isOpen: true },
      { $set: { status: 'OFFERED', offerExpiresAt } },
      { new: true }
    );
    return offered;
  } catch (err) {
    if (err.code === 11000) {
      return null;
    }
    throw err;
  }
}

export async function processExpiredOffers() {
  const now = new Date();
  const expired = await QueueEntry.find({
    status: 'OFFERED',
    isOpen: true,
    offerExpiresAt: { $lte: now },
  }).select('_id itemId');

  for (const entry of expired) {
    const updated = await QueueEntry.findOneAndUpdate(
      { _id: entry._id, status: 'OFFERED', isOpen: true },
      { $set: { status: 'EXPIRED', isOpen: false } },
      { new: true }
    );
    if (updated) {
      await offerNext(entry.itemId);
    }
  }
}

export async function joinQueue(user, itemId) {
  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    throw createHttpError(400, 'Invalid item ID');
  }

  const item = await Item.findOne({
    _id: itemId,
    communityCode: user.communityCode,
    isActive: true,
  });

  if (!item) {
    throw createHttpError(404, 'Item not found');
  }

  if (item.ownerId.toString() === user._id.toString()) {
    throw createHttpError(400, 'You cannot join the queue for your own item');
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
      'You cannot join a queue while you have an overdue loan'
    );
  }

  const activeRequests = await Request.find({
    itemId: item._id,
    status: { $in: ['DISPUTED', 'BORROWED', 'RETURN_SENT', 'APPROVED'] },
  }).select('status startDate endDate');

  const availability = getAvailability(item, activeRequests, today);
  if (availability.state === 'FREE') {
    throw createHttpError(409, 'Item is currently free — you can request it directly');
  }

  try {
    const entry = await QueueEntry.create({
      itemId: item._id,
      userId: user._id,
      communityCode: user.communityCode,
      status: 'WAITING',
      joinedAt: new Date(),
      isOpen: true,
    });
    const position = await getQueuePosition(item._id, entry);
    return { entry, position };
  } catch (err) {
    if (err.code === 11000) {
      const existing = await QueueEntry.findOne({
        itemId: item._id,
        userId: user._id,
        isOpen: true,
      });
      const position = existing ? await getQueuePosition(item._id, existing) : 1;
      throw createHttpError(409, `You are already in the queue at position #${position}`);
    }
    throw err;
  }
}

export async function leaveQueue(user, itemId) {
  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    throw createHttpError(400, 'Invalid item ID');
  }

  const entry = await QueueEntry.findOne({
    itemId,
    userId: user._id,
    communityCode: user.communityCode,
    isOpen: true,
  });

  if (!entry) {
    throw createHttpError(404, 'You are not in the queue for this item');
  }

  const wasOffered = entry.status === 'OFFERED';

  const updated = await QueueEntry.findOneAndUpdate(
    { _id: entry._id, isOpen: true },
    { $set: { status: 'LEFT', isOpen: false } },
    { new: true }
  );

  if (updated && wasOffered) {
    await offerNext(itemId);
  }

  return { message: 'Left the queue' };
}

export async function listMyQueues(user) {
  await processExpiredOffers();

  const entries = await QueueEntry.find({
    userId: user._id,
    communityCode: user.communityCode,
  })
    .populate({
      path: 'itemId',
      select: 'name category condition imageUrl location maxDays isActive ownerId',
      populate: { path: 'ownerId', select: 'name' },
    })
    .sort({ createdAt: -1 });

  const results = [];
  for (const entry of entries) {
    const obj = entry.toObject();
    if (entry.isOpen && entry.itemId) {
      obj.position = await getQueuePosition(entry.itemId._id, entry);
    } else {
      obj.position = null;
    }
    results.push(obj);
  }

  return results;
}

export async function acceptOffer(user, queueId, { startDate, endDate, message = '' }) {
  await processExpiredOffers();

  if (!mongoose.Types.ObjectId.isValid(queueId)) {
    throw createHttpError(400, 'Invalid queue ID');
  }

  const entry = await QueueEntry.findOne({
    _id: queueId,
    communityCode: user.communityCode,
  });

  if (!entry) {
    throw createHttpError(404, 'Queue entry not found');
  }

  if (entry.userId.toString() !== user._id.toString()) {
    throw createHttpError(403, 'Only the offered user can accept this offer');
  }

  if (entry.status !== 'OFFERED' || !entry.isOpen) {
    throw createHttpError(409, 'This offer is no longer active');
  }

  if (entry.offerExpiresAt && entry.offerExpiresAt <= new Date()) {
    await QueueEntry.findOneAndUpdate(
      { _id: entry._id, status: 'OFFERED' },
      { $set: { status: 'EXPIRED', isOpen: false } }
    );
    await offerNext(entry.itemId);
    throw createHttpError(409, 'This offer has expired');
  }

  const request = await createRequest(user, {
    itemId: entry.itemId.toString(),
    startDate,
    endDate,
    message,
    fromQueueOfferId: entry._id,
  });

  const acceptedEntry = await QueueEntry.findOneAndUpdate(
    { _id: entry._id, status: 'OFFERED', isOpen: true },
    { $set: { status: 'ACCEPTED', isOpen: false } },
    { new: true }
  );

  return { request, entry: acceptedEntry };
}

export async function declineOffer(user, queueId) {
  await processExpiredOffers();

  if (!mongoose.Types.ObjectId.isValid(queueId)) {
    throw createHttpError(400, 'Invalid queue ID');
  }

  const entry = await QueueEntry.findOne({
    _id: queueId,
    communityCode: user.communityCode,
  });

  if (!entry) {
    throw createHttpError(404, 'Queue entry not found');
  }

  if (entry.userId.toString() !== user._id.toString()) {
    throw createHttpError(403, 'Only the offered user can decline this offer');
  }

  if (entry.status !== 'OFFERED' || !entry.isOpen) {
    throw createHttpError(409, 'This offer is no longer active');
  }

  const updated = await QueueEntry.findOneAndUpdate(
    { _id: entry._id, status: 'OFFERED', isOpen: true },
    { $set: { status: 'LEFT', isOpen: false } },
    { new: true }
  );

  if (updated) {
    await offerNext(entry.itemId);
  }

  return { message: 'Offer declined' };
}

export async function closeQueueForRemovedItem(itemId) {
  await QueueEntry.updateMany(
    { itemId, isOpen: true },
    { $set: { status: 'LEFT', isOpen: false, reason: 'Item was removed' } }
  );
}
