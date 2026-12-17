import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Edit3,
  MapPin,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getInclusiveDays, getTodayIST } from '../utils/date.js';
import ItemImage from '../components/ItemImage.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge, { getAvailabilityTone } from '../components/ui/Badge.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Input from '../components/ui/Input.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ListSkeleton } from '../components/ui/Skeleton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

export default function ItemDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { cartItemIds, addToCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const today = getTodayIST();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [addingToKit, setAddingToKit] = useState(false);
  const [joiningQueue, setJoiningQueue] = useState(false);
  const [queueEntry, setQueueEntry] = useState(null);

  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [message, setMessage] = useState('');
  const [dateError, setDateError] = useState('');
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadItem() {
      setLoading(true);
      try {
        const [itemRes, queueRes] = await Promise.all([
          api.get(`/items/${id}`),
          api.get('/queues/mine').catch(() => ({ data: { entries: [] } })),
        ]);
        if (active) {
          setItem(itemRes.data.item);
          const openEntry = (queueRes.data.entries || []).find(
            (e) => (e.itemId?._id || e.itemId) === id && e.isOpen
          );
          setQueueEntry(openEntry || null);
        }
      } catch (err) {
        if (active) {
          showToast(getErrorMessage(err));
          setItem(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadItem();
    return () => {
      active = false;
    };
  }, [id, showToast]);

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await api.delete(`/items/${id}`);
      showToast('Item removed', 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(getErrorMessage(err));
      setRemoving(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleAddToKit = async () => {
    setAddingToKit(true);
    try {
      await addToCart(item._id);
      showToast('Added to kit', 'success');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setAddingToKit(false);
    }
  };

  const handleJoinQueue = async () => {
    setJoiningQueue(true);
    try {
      const res = await api.post(`/items/${item._id}/queue`);
      setQueueEntry({ ...res.data.entry, position: res.data.position });
      showToast(`Joined queue at position #${res.data.position}`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setJoiningQueue(false);
    }
  };

  const handleLeaveQueue = async () => {
    setJoiningQueue(true);
    try {
      await api.delete(`/items/${item._id}/queue`);
      setQueueEntry(null);
      showToast('Left queue', 'success');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setJoiningQueue(false);
    }
  };

  const handleRequest = async (e) => {
    e.preventDefault();
    setDateError('');
    const selectedDays = getInclusiveDays(startDate, endDate);
    if (selectedDays < 1) {
      setDateError('End date must be on or after start date.');
      return;
    }
    if (item && selectedDays > item.maxDays) {
      setDateError(`Maximum borrow duration is ${item.maxDays} days.`);
      return;
    }

    setRequesting(true);
    try {
      await api.post('/requests', {
        itemId: id,
        startDate,
        endDate,
        message,
      });
      showToast('Borrow request sent', 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setRequesting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto">
        <ListSkeleton count={2} />
      </div>
    );
  }

  if (!item) {
    return (
      <EmptyState
        message="Item not found or no longer available."
        actionLabel="Back to Browse"
        actionTo="/browse"
      />
    );
  }

  const isOwner = user && item.ownerId?._id === user._id;
  const inKit = cartItemIds.has(item._id);
  const days = getInclusiveDays(startDate, endDate);
  const availState = item.availability?.state || 'FREE';

  return (
    <div className="space-y-5 pb-20 md:pb-0">
      <Link
        to="/browse"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Browse</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card className="lg:col-span-2 overflow-hidden">
          <div className="aspect-[4/3] w-full overflow-hidden">
            <ItemImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
          </div>
          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-primary uppercase tracking-wide">
                  {item.category}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-ink mt-1">{item.name}</h1>
                <p className="text-sm text-muted mt-1">Condition: {item.condition}</p>
              </div>
              <Badge tone={getAvailabilityTone(availState)}>
                {item.availability?.label || 'Free today'}
              </Badge>
            </div>

            {item.description && (
              <p className="text-sm text-ink whitespace-pre-line leading-relaxed">
                {item.description}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-border text-sm">
              <div className="flex items-center gap-3">
                <Avatar name={item.ownerId?.name || 'Member'} />
                <div className="min-w-0">
                  <div className="text-xs text-muted">Owner</div>
                  <div className="font-semibold text-ink truncate">
                    {item.ownerId?.name || 'Member'}
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs text-muted">
                    {item.ownerTrust?.averageRating != null ? (
                      <>
                        <Star
                          className="w-3 h-3 text-amber-500 fill-amber-500"
                          aria-hidden="true"
                        />
                        <span>
                          {item.ownerTrust.averageRating} ({item.ownerTrust.reviewCount})
                        </span>
                      </>
                    ) : (
                      <span>New member</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs text-muted">Pickup Location</div>
                  <div className="font-medium text-ink">
                    {item.location || 'Not specified'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs text-muted">Max Borrow Duration</div>
                  <div className="font-medium text-ink">
                    {item.maxDays} {item.maxDays === 1 ? 'day' : 'days'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>

        <Card id="action-panel" className="lg:col-span-1 p-6 space-y-4 lg:sticky lg:top-24">
          {isOwner ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Your Listing</span>
              </div>
              <p className="text-xs text-muted">
                Update availability notes, condition, or remove this listing from your community.
              </p>
              <Link
                to={`/items/${item._id}/edit`}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Edit3 className="w-4 h-4" aria-hidden="true" />
                <span>Edit Item</span>
              </Link>
              <Button
                type="button"
                variant="dangerOutline"
                onClick={() => setConfirmDeleteOpen(true)}
                className="w-full"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Remove Item</span>
              </Button>
            </div>
          ) : queueEntry?.status === 'OFFERED' ? (
            <div className="space-y-4">
              <Badge tone="blue">Offer Active</Badge>
              <h2 className="text-lg font-bold text-ink">It&apos;s your turn!</h2>
              <p className="text-xs text-muted leading-relaxed">
                This item is reserved for you in the queue. Open your Dashboard to pick dates and
                confirm before the timer expires.
              </p>
              <Link
                to="/dashboard"
                className="w-full inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-full bg-primary text-white text-sm font-medium hover:bg-primary-hover"
              >
                Respond in Dashboard
              </Link>
              <Button
                type="button"
                variant="dangerOutline"
                loading={joiningQueue}
                onClick={handleLeaveQueue}
                className="w-full"
              >
                Leave queue
              </Button>
            </div>
          ) : queueEntry ? (
            <div className="space-y-4">
              <Badge tone="amber">In Queue</Badge>
              <h2 className="text-lg font-bold text-ink">
                You are #{queueEntry.position || 1} in queue
              </h2>
              <p className="text-xs text-muted leading-relaxed">
                We&apos;ll notify you on your Dashboard as soon as this item is returned.
              </p>
              <Link
                to="/dashboard"
                className="w-full inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-full bg-primary text-white text-sm font-medium hover:bg-primary-hover"
              >
                View in Dashboard
              </Link>
              <Button
                type="button"
                variant="dangerOutline"
                loading={joiningQueue}
                onClick={handleLeaveQueue}
                className="w-full"
              >
                Leave queue
              </Button>
            </div>
          ) : availState !== 'FREE' ? (
            <div className="space-y-4">
              <Badge tone={getAvailabilityTone(availState)}>
                {item.availability?.label || 'Taken'}
              </Badge>
              <h2 className="text-lg font-bold text-ink">Currently Taken</h2>
              <p className="text-xs text-muted leading-relaxed">
                Join the waiting queue to get first priority when the current borrower returns it.
              </p>
              <Button
                type="button"
                variant="primary"
                loading={joiningQueue}
                onClick={handleJoinQueue}
                className="w-full"
              >
                Join queue
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={addingToKit}
                disabled={inKit}
                onClick={handleAddToKit}
                className="w-full"
              >
                {inKit ? 'In kit' : 'Add to kit'}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleRequest} noValidate className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-lg text-ink">Request to Borrow</h2>
                <Badge tone="green" showIcon={false}>
                  Max {item.maxDays}d
                </Badge>
              </div>

              <Input
                id="req-start"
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
                  id="req-end"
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
                    <strong className={days > item.maxDays ? 'text-red-600' : 'text-ink'}>
                      {days} {days === 1 ? 'day' : 'days'}
                    </strong>{' '}
                    (limit: {item.maxDays})
                  </span>
                </p>
              </div>

              <Textarea
                id="req-message"
                label="Message (optional)"
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Pickup time or purpose..."
              />

              <Button type="submit" loading={requesting} className="w-full">
                Request
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={addingToKit}
                disabled={inKit}
                onClick={handleAddToKit}
                className="w-full"
              >
                {inKit ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>In kit</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add to kit</span>
                  </>
                )}
              </Button>
            </form>
          )}
        </Card>
      </div>

      {!isOwner && (
        <div className="md:hidden fixed bottom-[54px] inset-x-0 z-30 bg-surface border-t border-border px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-ink truncate">{item.name}</div>
            <div className="text-[11px] text-muted">{item.availability?.label || 'Free today'}</div>
          </div>
          {queueEntry ? (
            <Link
              to="/dashboard"
              className="px-4 py-2 min-h-[40px] inline-flex items-center rounded-full bg-primary text-white text-xs font-medium shrink-0"
            >
              {queueEntry.status === 'OFFERED' ? 'Respond' : `Queue #${queueEntry.position || 1}`}
            </Link>
          ) : availState !== 'FREE' ? (
            <Button
              type="button"
              size="sm"
              loading={joiningQueue}
              onClick={handleJoinQueue}
              className="shrink-0"
            >
              Join queue
            </Button>
          ) : (
            <a
              href="#action-panel"
              className="px-4 py-2 min-h-[40px] inline-flex items-center rounded-full bg-primary text-white text-xs font-medium shrink-0"
            >
              Request
            </a>
          )}
        </div>
      )}

      <Modal
        open={confirmDeleteOpen}
        title="Remove this item?"
        message="This will remove the listing from your community and close any pending or approved requests."
        confirmLabel="Remove Item"
        loading={removing}
        onConfirm={handleRemove}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
