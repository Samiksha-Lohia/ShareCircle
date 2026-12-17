import mongoose from 'mongoose';
import CartItem from '../models/CartItem.js';
import Item from '../models/Item.js';
import Request from '../models/Request.js';
import { getAvailability } from '../utils/availability.js';
import { getTodayIST } from '../utils/date.js';
import { createHttpError } from '../utils/validators.js';
import { createRequest } from './requestService.js';

export async function getCart(user) {
  const cartItems = await CartItem.find({
    userId: user._id,
    communityCode: user.communityCode,
  })
    .populate({
      path: 'itemId',
      select: 'name category condition imageUrl location maxDays isActive ownerId',
      populate: { path: 'ownerId', select: 'name' },
    })
    .sort({ createdAt: -1 });

  const validItemIds = cartItems
    .filter((c) => c.itemId)
    .map((c) => c.itemId._id);

  const today = getTodayIST();
  const activeRequests =
    validItemIds.length > 0
      ? await Request.find({
          itemId: { $in: validItemIds },
          status: { $in: ['DISPUTED', 'BORROWED', 'RETURN_SENT', 'APPROVED'] },
        }).select('itemId status startDate endDate')
      : [];

  const byItem = new Map();
  for (const r of activeRequests) {
    const key = r.itemId.toString();
    if (!byItem.has(key)) byItem.set(key, []);
    byItem.get(key).push(r);
  }

  return cartItems.map((c) => {
    const obj = c.toObject();
    if (obj.itemId) {
      obj.itemId.availability = getAvailability(
        obj.itemId,
        byItem.get(obj.itemId._id.toString()) || [],
        today
      );
    }
    return obj;
  });
}

export async function addToCart(user, itemId) {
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
    throw createHttpError(400, 'You cannot add your own item to your kit');
  }

  try {
    const cartItem = await CartItem.create({
      userId: user._id,
      itemId: item._id,
      communityCode: user.communityCode,
    });
    return cartItem;
  } catch (err) {
    if (err.code === 11000) {
      throw createHttpError(409, 'Item is already in your kit');
    }
    throw err;
  }
}

export async function removeFromCart(user, itemId) {
  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    throw createHttpError(400, 'Invalid item ID');
  }

  const res = await CartItem.deleteOne({
    userId: user._id,
    itemId,
    communityCode: user.communityCode,
  });

  if (res.deletedCount === 0) {
    throw createHttpError(404, 'Item not in kit');
  }

  return { message: 'Removed from kit' };
}

export async function sendCart(user, { startDate, endDate, message = '' }) {
  const cartItems = await CartItem.find({
    userId: user._id,
    communityCode: user.communityCode,
  }).populate('itemId', 'name');

  if (cartItems.length === 0) {
    throw createHttpError(400, 'Your kit is empty');
  }

  const kitId = new mongoose.Types.ObjectId();
  const results = [];
  const succeededCartIds = [];

  for (const ci of cartItems) {
    const targetItemId = ci.itemId?._id ? ci.itemId._id.toString() : ci.itemId?.toString();
    const itemName = ci.itemId?.name || 'Item';
    try {
      await createRequest(user, {
        itemId: targetItemId,
        startDate,
        endDate,
        message,
        kitId,
      });
      succeededCartIds.push(ci._id);
      results.push({
        itemId: targetItemId,
        name: itemName,
        ok: true,
        message: 'Request sent',
      });
    } catch (err) {
      results.push({
        itemId: targetItemId,
        name: itemName,
        ok: false,
        message: err.message || 'Failed to send request',
      });
    }
  }

  if (succeededCartIds.length > 0) {
    await CartItem.deleteMany({ _id: { $in: succeededCartIds } });
  }

  return { kitId, results };
}
