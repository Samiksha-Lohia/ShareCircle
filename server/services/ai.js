import { GoogleGenAI, Type } from '@google/genai';
import Item from '../models/Item.js';
import Request from '../models/Request.js';
import { getAvailability } from '../utils/availability.js';
import { CATEGORIES } from '../utils/constants.js';
import { getTodayIST } from '../utils/date.js';
import { createHttpError } from '../utils/validators.js';

const AI_TIMEOUT_MS = 10000;

function getClientAndModel() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw createHttpError(503, 'AI is unavailable right now');
  }
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  return { ai: new GoogleGenAI({ apiKey }), model };
}

async function generateStructuredJSON(contents, responseSchema) {
  const { ai, model } = getClientAndModel();
  const candidates = [...new Set([model, 'gemini-2.5-flash-lite', model])];
  const deadline = Date.now() + AI_TIMEOUT_MS;

  let lastErr;
  for (const candidateModel of candidates) {
    const remaining = deadline - Date.now();
    if (remaining <= 200) break;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);

    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model: candidateModel,
          contents,
          config: {
            responseMimeType: 'application/json',
            responseSchema,
          },
        }),
        new Promise((_, reject) => {
          controller.signal.addEventListener('abort', () =>
            reject(new Error('AI request timed out'))
          );
        }),
      ]);

      const text = response?.text;
      if (!text) {
        throw new Error('Empty AI response');
      }
      return JSON.parse(text);
    } catch (err) {
      lastErr = err;
      const msg = err?.message || '';
      console.error(`Gemini AI error (${candidateModel}):`, msg);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      if (!isTransient && candidateModel === model) {
        // Non-transient error (e.g. bad key); no point retrying
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastErr?.status === 503) throw lastErr;
  throw createHttpError(503, 'AI is unavailable right now');
}

export async function buildSmartKit(user, prompt) {
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    throw createHttpError(400, 'Please enter what you need');
  }

  const items = await Item.find({
    communityCode: user.communityCode,
    isActive: true,
    ownerId: { $ne: user._id },
  })
    .select('name category description location imageUrl maxDays ownerId')
    .populate('ownerId', 'name')
    .limit(100)
    .sort({ createdAt: -1 });

  if (items.length === 0) {
    return { matches: [], missing: [] };
  }

  const itemMap = new Map();
  const catalogForModel = items.map((item) => {
    const id = item._id.toString();
    itemMap.set(id, item);
    return {
      id,
      name: item.name,
      category: item.category,
      description: item.description || '',
    };
  });

  const schema = {
    type: Type.OBJECT,
    properties: {
      matches: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            itemId: { type: Type.STRING },
            reason: { type: Type.STRING },
          },
          required: ['itemId', 'reason'],
        },
      },
      missing: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
    required: ['matches', 'missing'],
  };

  const modelPrompt = `You are helping a community member find items to borrow for their need.
User need: "${prompt.trim()}"

Available community items (JSON):
${JSON.stringify(catalogForModel)}

Select only items from the list above that genuinely help with the user's need. Return their exact "itemId" and a short "reason". Also list any essential items they need that nobody has listed in "missing".`;

  const parsed = await generateStructuredJSON(modelPrompt, schema);

  const rawMatches = Array.isArray(parsed?.matches) ? parsed.matches : [];
  const rawMissing = Array.isArray(parsed?.missing) ? parsed.missing : [];

  const seenIds = new Set();
  const validMatchedItems = [];
  const reasonById = new Map();

  for (const m of rawMatches) {
    const id = typeof m?.itemId === 'string' ? m.itemId.trim() : '';
    if (!id || !itemMap.has(id) || seenIds.has(id)) continue;
    seenIds.add(id);
    validMatchedItems.push(itemMap.get(id));
    reasonById.set(
      id,
      typeof m.reason === 'string' && m.reason.trim()
        ? m.reason.trim()
        : 'Matches your request'
    );
  }

  const today = getTodayIST();
  const matchedIds = validMatchedItems.map((i) => i._id);
  const activeRequests =
    matchedIds.length > 0
      ? await Request.find({
          itemId: { $in: matchedIds },
          status: { $in: ['DISPUTED', 'BORROWED', 'RETURN_SENT', 'APPROVED'] },
        }).select('itemId status startDate endDate')
      : [];

  const reqByItem = new Map();
  for (const r of activeRequests) {
    const key = r.itemId.toString();
    if (!reqByItem.has(key)) reqByItem.set(key, []);
    reqByItem.get(key).push(r);
  }

  const matches = validMatchedItems.map((item) => {
    const id = item._id.toString();
    return {
      itemId: id,
      name: item.name,
      category: item.category,
      location: item.location,
      imageUrl: item.imageUrl,
      maxDays: item.maxDays,
      ownerName: item.ownerId?.name || 'Member',
      reason: reasonById.get(id),
      availability: getAvailability(item, reqByItem.get(id) || [], today),
    };
  });

  const missing = [
    ...new Set(
      rawMissing
        .filter((s) => typeof s === 'string' && s.trim())
        .map((s) => s.trim())
    ),
  ];

  return { matches, missing };
}

export async function autofillListing(name) {
  if (!name || typeof name !== 'string' || !name.trim()) {
    throw createHttpError(400, 'Item name is required');
  }

  const schema = {
    type: Type.OBJECT,
    properties: {
      category: { type: Type.STRING },
      description: { type: Type.STRING },
    },
    required: ['category', 'description'],
  };

  const modelPrompt = `Given an item name for a neighborhood/college lending library: "${name.trim()}".
Pick the single best category from this exact list: ${JSON.stringify(CATEGORIES)}.
If none fit well, use "Other".
Write a short, practical 1-2 sentence description suitable for borrowers.`;

  const parsed = await generateStructuredJSON(modelPrompt, schema);

  const category = CATEGORIES.includes(parsed?.category) ? parsed.category : 'Other';
  const description =
    typeof parsed?.description === 'string' ? parsed.description.trim() : '';

  return { category, description };
}
