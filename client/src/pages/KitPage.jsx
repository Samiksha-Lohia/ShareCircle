import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  PackageX,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getInclusiveDays, getTodayIST } from '../utils/date.js';
import ItemImage from '../components/ItemImage.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge, { getAvailabilityTone } from '../components/ui/Badge.jsx';
import Input from '../components/ui/Input.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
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
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="Kit Cart"
        subtitle="Bundle multiple items into one borrow request or let AI assemble a kit for your task."
        action={
          <Link
            to="/browse"
            className="inline-flex items-center px-5 py-2.5 min-h-[44px] rounded-full border border-border bg-surface text-sm font-medium text-ink hover:bg-stone-100"
          >
            Browse Items
          </Link>
        }
      />

      <Card className="p-6 space-y-4 border-teal-200 bg-primary-soft/25">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-ink">Smart Kit Builder</h2>
            <p className="text-xs text-muted mt-0.5">
              Tell us what you are preparing for and we&apos;ll suggest matching items from neighbours.
            </p>
          </div>
        </div>

        <form onSubmit={handleFindItems} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="ai-kit-prompt" className="sr-only">
            Describe what you need
          </label>
          <input
            id="ai-kit-prompt"
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="e.g. I have a physics practical tomorrow"
            className="flex-1 px-4 py-2.5 min-h-[44px] bg-surface border border-border rounded-full text-sm text-ink placeholder:text-stone-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
          <Button type="submit" loading={aiLoading} disabled={!aiPrompt.trim()}>
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Find items</span>
          </Button>
        </form>

        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((example) => (
            <button
              key={example}
              type="button"
              disabled={aiLoading}
              onClick={() => handleExampleClick(example)}
              className="px-3.5 py-1.5 min-h-[34px] rounded-full bg-surface border border-border hover:bg-stone-100 text-xs font-medium text-ink transition-colors duration-150 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {example}
            </button>
          ))}
        </div>

        {aiResult && (
          <div className="pt-4 border-t border-border space-y-4">
            {aiResult.matches?.length === 0 ? (
              <p className="text-sm text-muted">
                No matching items found in your community.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {aiResult.matches.map((m) => {
                  const inKit = cartItemIds.has(m.itemId);
                  return (
                    <Card key={m.itemId} className="p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link
                            to={`/items/${m.itemId}`}
                            className="font-bold text-sm text-ink hover:text-primary"
                          >
                            {m.name}
                          </Link>
                          <Badge tone={getAvailabilityTone(m.availability?.state)}>
                            {m.availability?.label || 'Free today'}
                          </Badge>
                        </div>
                        <p className="text-xs text-ink leading-relaxed">{m.reason}</p>
                        <p className="text-xs text-muted">By {m.ownerName}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={inKit ? 'secondary' : 'primary'}
                        loading={addingAiId === m.itemId}
                        disabled={inKit}
                        onClick={() => handleAiAdd(m.itemId)}
                        className="w-full"
                      >
                        {inKit ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>In kit</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Add to kit</span>
                          </>
                        )}
                      </Button>
                    </Card>
                  );
                })}
              </div>
            )}

            {aiResult.missing?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950">
                <PackageX className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-semibold">Nobody has listed:</span>{' '}
                  {aiResult.missing.join(', ')}
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-lg font-bold text-ink">
            Selected Items ({cartItems.length})
          </h2>

          {cartLoading ? (
            <ListSkeleton count={2} />
          ) : cartItems.length === 0 ? (
            <EmptyState
              message="Your kit is empty. Browse items or use the Smart Kit Builder above."
              actionLabel="Browse Community Items"
              actionTo="/browse"
            />
          ) : (
            <div className="space-y-3">
              {cartItems.map((ci) => {
                const item = ci.itemId;
                const targetId = item?._id || ci.itemId;
                return (
                  <Card key={ci._id} className="p-4 flex items-center gap-4">
                    <ItemImage
                      src={item?.imageUrl}
                      alt={item?.name || 'Item'}
                      className="w-20 h-20 object-cover rounded-xl shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      {item ? (
                        <Link
                          to={`/items/${item._id}`}
                          className="font-bold text-sm text-ink hover:text-primary block truncate"
                        >
                          {item.name}
                        </Link>
                      ) : (
                        <span className="font-bold text-sm text-ink">Removed item</span>
                      )}
                      <p className="text-xs text-muted mt-0.5">
                        Owner: {item?.ownerId?.name || 'Member'} &middot; Max {item?.maxDays ?? '-'}{' '}
                        days
                      </p>
                      <div className="mt-2">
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
                      aria-label={`Remove ${item?.name || 'item'} from kit`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Remove</span>
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-1 lg:sticky lg:top-24 space-y-4">
          {results && (
            <Card className="p-5 space-y-3">
              <h2 className="font-bold text-sm text-ink">Send Summary</h2>
              <ul className="space-y-2 text-xs">
                {results.map((r, idx) => (
                  <li
                    key={`${r.itemId}-${idx}`}
                    className={`p-3 rounded-xl border flex items-start justify-between gap-2 ${
                      r.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-red-50 border-red-200 text-red-950'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      {r.ok ? (
                        <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                      )}
                      <div>
                        <div className="font-semibold">{r.name}</div>
                        <div className="mt-0.5">{r.message}</div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {cartItems.length > 0 && (
            <Card className="p-5">
              <form onSubmit={handleSend} noValidate className="space-y-4">
                <h2 className="font-bold text-base text-ink">
                  Send Kit Request ({cartItems.length} {cartItems.length === 1 ? 'item' : 'items'})
                </h2>

                <Input
                  id="kit-start"
                  label="Start Date"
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
                />

                <div>
                  <Input
                    id="kit-end"
                    label="End Date"
                    type="date"
                    required
                    min={startDate || today}
                    value={endDate}
                    error={dateError}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setDateError('');
                    }}
                  />
                  <p className="inline-flex items-center gap-1.5 text-xs text-muted mt-1.5">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Selected:{' '}
                      <strong className="text-ink">
                        {days} {days === 1 ? 'day' : 'days'}
                      </strong>
                    </span>
                  </p>
                </div>

                <Textarea
                  id="kit-msg"
                  label="Message (optional)"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Shared note for all owners..."
                />

                <div className="fixed bottom-[54px] inset-x-0 p-3 bg-surface border-t border-border z-30 lg:static lg:p-0 lg:bg-transparent lg:border-0">
                  <Button type="submit" loading={sending} className="w-full">
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Send Kit Request</span>
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
