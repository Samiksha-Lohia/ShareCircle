import mongoose from 'mongoose';
import Item from '../models/Item.js';
import Request from '../models/Request.js';
import { getAvailability } from '../utils/availability.js';
import { CATEGORIES, CONDITIONS } from '../utils/constants.js';
import { getTodayIST } from '../utils/date.js';
import { createHttpError } from '../utils/validators.js';
import { closeRequestsForRemovedItem } from './requestService.js';
import { closeQueueForRemovedItem } from './queueService.js';
import { getTrustSummaries } from './trustService.js';

const EDITABLE_FIELDS = [
  'name',
  'category',
  'description',
  'condition',
  'imageUrl',
  'location',
  'maxDays',
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatItem(itemDoc, activeRequests = [], today = getTodayIST()) {
  const obj = typeof itemDoc.toObject === 'function' ? itemDoc.toObject() : { ...itemDoc };
  obj.availability = getAvailability(obj, activeRequests, today);
  return obj;
}

async function attachAvailabilityToItems(items) {
  if (items.length === 0) return [];
  const today = getTodayIST();
  const itemIds = items.map((i) => i._id);
  const ownerIds = items.map((i) => i.ownerId?._id || i.ownerId);

  const [activeRequests, trustMap] = await Promise.all([
    Request.find({
      itemId: { $in: itemIds },
      status: { $in: ['DISPUTED', 'BORROWED', 'RETURN_SENT', 'APPROVED'] },
    }).select('itemId status startDate endDate'),
    getTrustSummaries(ownerIds),
  ]);

  const byItem = new Map();
  for (const req of activeRequests) {
    const key = req.itemId.toString();
    if (!byItem.has(key)) byItem.set(key, []);
    byItem.get(key).push(req);
  }

  return items.map((item) => {
    const formatted = formatItem(item, byItem.get(item._id.toString()) || [], today);
    const ownerKey = (formatted.ownerId?._id || formatted.ownerId)?.toString();
    formatted.ownerTrust = ownerKey ? trustMap.get(ownerKey) : null;
    return formatted;
  });
}

function parseMaxDays(value) {
  if (value === undefined || value === null || value === '') {
    return 7;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw createHttpError(400, 'Max borrow days must be a whole number of at least 1');
  }
  return num;
}

export async function listCommunityItems(user, { search = '', category = '' } = {}) {
  const filter = {
    communityCode: user.communityCode,
    isActive: true,
  };

  if (category && category.trim() && category.trim() !== 'All') {
    filter.category = category.trim();
  }

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { location: regex }];
  }

  const [items, completedShares] = await Promise.all([
    Item.find(filter).populate('ownerId', 'name').sort({ createdAt: -1 }),
    Request.countDocuments({ communityCode: user.communityCode, status: 'COMPLETED' }),
  ]);

  const formattedItems = await attachAvailabilityToItems(items);
  return { items: formattedItems, completedShares };
}

export async function listMyItems(user) {
  const items = await Item.find({
    ownerId: user._id,
    communityCode: user.communityCode,
    isActive: true,
  })
    .populate('ownerId', 'name')
    .sort({ createdAt: -1 });

  return attachAvailabilityToItems(items);
}

export async function getItemById(user, id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, 'Invalid item ID');
  }

  const item = await Item.findOne({
    _id: id,
    communityCode: user.communityCode,
    isActive: true,
  }).populate('ownerId', 'name');

  if (!item) {
    throw createHttpError(404, 'Item not found');
  }

  const [formatted] = await attachAvailabilityToItems([item]);
  return formatted;
}

export async function createItem(user, body) {
  const { name, category, description, condition, imageUrl, location, maxDays } = body || {};

  if (!name || typeof name !== 'string' || !name.trim()) {
    throw createHttpError(400, 'Item name is required');
  }
  if (!category || !CATEGORIES.includes(category)) {
    throw createHttpError(400, 'Please select a valid category');
  }
  if (!condition || !CONDITIONS.includes(condition)) {
    throw createHttpError(400, 'Please select a valid condition');
  }

  const parsedMaxDays = parseMaxDays(maxDays);

  const item = await Item.create({
    ownerId: user._id,
    communityCode: user.communityCode,
    name: name.trim(),
    category,
    description: typeof description === 'string' ? description.trim() : '',
    condition,
    imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
    location: typeof location === 'string' ? location.trim() : '',
    maxDays: parsedMaxDays,
  });

  await item.populate('ownerId', 'name');
  return formatItem(item);
}

export async function updateItem(user, id, body) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, 'Invalid item ID');
  }

  const item = await Item.findOne({
    _id: id,
    communityCode: user.communityCode,
    isActive: true,
  });

  if (!item) {
    throw createHttpError(404, 'Item not found');
  }

  if (item.ownerId.toString() !== user._id.toString()) {
    throw createHttpError(403, 'Only the owner can edit this item');
  }

  for (const field of EDITABLE_FIELDS) {
    if (body && Object.prototype.hasOwnProperty.call(body, field)) {
      const val = body[field];
      if (field === 'name') {
        if (!val || typeof val !== 'string' || !val.trim()) {
          throw createHttpError(400, 'Item name is required');
        }
        item.name = val.trim();
      } else if (field === 'category') {
        if (!CATEGORIES.includes(val)) {
          throw createHttpError(400, 'Please select a valid category');
        }
        item.category = val;
      } else if (field === 'condition') {
        if (!CONDITIONS.includes(val)) {
          throw createHttpError(400, 'Please select a valid condition');
        }
        item.condition = val;
      } else if (field === 'maxDays') {
        item.maxDays = parseMaxDays(val);
      } else {
        item[field] = typeof val === 'string' ? val.trim() : '';
      }
    }
  }

  await item.save();
  await item.populate('ownerId', 'name');
  const [formatted] = await attachAvailabilityToItems([item]);
  return formatted;
}

export async function deleteItem(user, id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, 'Invalid item ID');
  }

  const item = await Item.findOne({
    _id: id,
    communityCode: user.communityCode,
    isActive: true,
  });

  if (!item) {
    throw createHttpError(404, 'Item not found');
  }

  if (item.ownerId.toString() !== user._id.toString()) {
    throw createHttpError(403, 'Only the owner can remove this item');
  }

  const blocking = await Request.findOne({
    itemId: item._id,
    status: { $in: ['BORROWED', 'RETURN_SENT', 'DISPUTED'] },
  });
  if (blocking) {
    throw createHttpError(
      409,
      'Cannot remove item while it is borrowed, awaiting return confirmation, or disputed'
    );
  }

  item.isActive = false;
  await item.save();
  await closeRequestsForRemovedItem(item._id);
  await closeQueueForRemovedItem(item._id);
  return { message: 'Item removed' };
}
