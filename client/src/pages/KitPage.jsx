import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getInclusiveDays, getTodayIST } from '../utils/date.js';
import ItemImage from '../components/ItemImage.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge, { getAvailabilityTone } from '../components/ui/Badge.jsx';
import { ListSkeleton } from '../components/ui/Skeleton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const EXAMPLE_PROMPTS = [
  'I have a physics practical tomorrow',
  'I want to play sports tonight',
  'My laptop needs a display cable',
];

export default function KitPage() {
  const { cartItems, cartItemIds, cartLoading, addToCart, removeFromCart, sendCart } = useCart();
  const { showToast } = useToast();

  const today = getTodayIST();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [message, setMessage] = useState('');
  const [dateError, setDateError] = useState('');
  const [removingId, setRemovingId] = useState(null);
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState(null);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [addingAiId, setAddingAiId] = useState(null);

  const runSmartKit = async (promptText) => {
    if (!promptText.trim()) return;
    setAiLoading(true);
    try {
      const res = await api.post('/ai/kit', { prompt: promptText.trim() });
      setAiResult(res.data);
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  const handleFindItems = (e) => {
    e.preventDefault();
    runSmartKit(aiPrompt);
  };

  const handleExampleClick = (example) => {
    setAiPrompt(example);
    runSmartKit(example);
  };

  const handleAiAdd = async (itemId) => {
    setAddingAiId(itemId);
    try {
      await addToCart(itemId);
      showToast('Added to kit', 'success');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setAddingAiId(null);
    }
  };

  const handleRemove = async (itemId) => {
    setRemovingId(itemId);
    try {
      await removeFromCart(itemId);
      showToast('Removed from kit', 'success');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setRemovingId(null);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    setDateError('');
    if (getInclusiveDays(startDate, endDate) < 1) {
      setDateError('End date must be on or after start date.');
      return;
    }
    setSending(true);
    try {
      const data = await sendCart({ startDate, endDate, message });
      setResults(data.results || []);
      const okCount = (data.results || []).filter((r) => r.ok).length;
      const failCount = (data.results || []).length - okCount;
      if (failCount === 0) {
        showToast(`Sent ${okCount} request(s)`, 'success');
        setMessage('');
      } else {
        showToast(`${okCount} sent, ${failCount} failed — check summary`);
      }
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const days = getInclusiveDays(startDate, endDate);

  return (
    <div className="space-y-6 pb-16 lg:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Kit Cart</h1>
        <Link
          to="/browse"
          className="px-4 py-2 border border-gray-300 bg-white rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Browse Items
        </Link>
      </div>

      <Card className="p-5 space-y-3">
        <div>
          <h2 className="font-semibold text-base text-gray-900">Smart Kit Builder (AI)</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Describe what you need and we&apos;ll match available items in your community.
          </p>
        </div>

        <form onSubmit={handleFindItems} className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="ai-kit-prompt" className="sr-only">
            Describe what you need
          </label>
          <input
            id="ai-kit-prompt"
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="e.g. I have a physics practical tomorrow"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <Button type="submit" loading={aiLoading} disabled={!aiPrompt.trim()}>
            Find items
          </Button>
        </form>

        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((example) => (
            <button
              key={example}
              type="button"
              disabled={aiLoading}
              onClick={() => handleExampleClick(example)}
              className="px-3 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-xs text-gray-700 transition-colors disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {example}
            </button>
          ))}
        </div>

        {aiResult && (
          <div className="pt-3 border-t border-gray-100 space-y-3">
            {aiResult.matches?.length === 0 ? (
              <p className="text-sm text-gray-500">
                No matching items found in your community.
              </p>
            ) : (
              <div className="space-y-2">
                {aiResult.matches.map((m) => {
                  const inKit = cartItemIds.has(m.itemId);
                  return (
                    <div
                      key={m.itemId}
                      className="p-3 rounded-lg border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/items/${m.itemId}`}
                            className="font-semibold text-sm text-gray-900 hover:text-teal-700"
                          >
                            {m.name}
                          </Link>
                          <Badge tone={getAvailabilityTone(m.availability?.state)}>
                            {m.availability?.label || 'Free today'}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-700">{m.reason}</p>
                        <p className="text-xs text-gray-500">By {m.ownerName}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        loading={addingAiId === m.itemId}
                        disabled={inKit}
                        onClick={() => handleAiAdd(m.itemId)}
                        className="shrink-0"
                      >
                        {inKit ? 'In kit' : 'Add to kit'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {aiResult.missing?.length > 0 && (
              <p className="text-xs text-gray-600 bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                Nobody has listed: {aiResult.missing.join(', ')}
              </p>
            )}
          </div>
        )}
      </Card>

      {results && (
        <Card className="p-4 space-y-2">
          <h2 className="font-semibold text-sm text-gray-900">Send Summary</h2>
          <ul className="space-y-1.5 text-sm">
            {results.map((r, idx) => (
              <li
                key={`${r.itemId}-${idx}`}
                className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                  r.ok
                    ? 'bg-green-50 border-green-200 text-green-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <span className="font-medium">{r.name}</span>
                <span className="text-xs">{r.message}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {cartLoading ? (
        <ListSkeleton count={2} />
      ) : cartItems.length === 0 ? (
        <EmptyState
          message="Your kit is empty. Browse items or use the Smart Kit Builder above."
          actionLabel="Browse Community Items"
          actionTo="/browse"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-3">
            {cartItems.map((ci) => {
              const item = ci.itemId;
              const targetId = item?._id || ci.itemId;
              return (
                <Card key={ci._id} className="p-4 flex items-center gap-4">
                  <ItemImage
                    src={item?.imageUrl}
                    alt={item?.name || 'Item'}
                    className="w-20 h-20 object-cover rounded-lg shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    {item ? (
                      <Link
                        to={`/items/${item._id}`}
                        className="font-semibold text-gray-900 hover:text-teal-700 block truncate"
                      >
                        {item.name}
                      </Link>
                    ) : (
                      <span className="font-semibold text-gray-900">Removed item</span>
                    )}
                    <p className="text-xs text-gray-600 mt-0.5">
                      Owner: {item?.ownerId?.name || 'Member'} &middot; Max {item?.maxDays ?? '-'} days
                    </p>
                    <div className="mt-1.5">
                      {item?.isActive === false ? (
                        <Badge tone="red">Inactive / Removed</Badge>
                      ) : (
                        <Badge tone={getAvailabilityTone(item?.availability?.state)}>
                          {item?.availability?.label || 'Free today'}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="dangerOutline"
                    loading={removingId === targetId}
                    onClick={() => handleRemove(targetId)}
                  >
                    Remove
                  </Button>
                </Card>
              );
            })}
          </div>

          <Card className="p-5">
            <form onSubmit={handleSend} noValidate className="space-y-4">
              <h2 className="font-semibold text-base text-gray-900">
                Send Kit Request ({cartItems.length} {cartItems.length === 1 ? 'item' : 'items'})
              </h2>
              <div>
                <label htmlFor="kit-start" className="block text-xs font-medium text-gray-700 mb-1">
                  Start Date
                </label>
                <input
                  id="kit-start"
                  type="date"
                  required
                  min={today}
                  value={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (endDate < val) setEndDate(val);
                    setDateError('');
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label htmlFor="kit-end" className="block text-xs font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  id="kit-end"
                  type="date"
                  required
                  min={startDate || today}
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setDateError('');
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <p className="text-xs text-gray-600 mt-1">
                  Selected:{' '}
                  <span className="font-semibold text-gray-900">
                    {days} {days === 1 ? 'day' : 'days'}
                  </span>
                </p>
                {dateError && <p className="text-xs text-red-600 mt-1">{dateError}</p>}
              </div>
              <div>
                <label htmlFor="kit-msg" className="block text-xs font-medium text-gray-700 mb-1">
                  Message (optional)
                </label>
                <textarea
                  id="kit-msg"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Shared note for all owners..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div className="sticky bottom-3 z-20 lg:static">
                <Button type="submit" loading={sending} className="w-full shadow-md lg:shadow-none">
                  Send Kit Request
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
