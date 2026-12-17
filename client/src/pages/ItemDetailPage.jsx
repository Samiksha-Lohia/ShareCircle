import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getInclusiveDays, getTodayIST } from '../utils/date.js';
import ItemImage from '../components/ItemImage.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge, { getAvailabilityTone } from '../components/ui/Badge.jsx';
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
    <div className="space-y-4">
      <Link to="/browse" className="inline-block text-sm text-teal-700 font-medium hover:underline">
        &larr; Back to Browse
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card className="lg:col-span-2 overflow-hidden">
          <ItemImage src={item.imageUrl} alt={item.name} className="w-full h-64 sm:h-80 object-cover" />
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{item.name}</h1>
                <p className="text-sm text-gray-600 mt-1">
                  {item.category} &middot; Condition: {item.condition}
                </p>
              </div>
              <Badge tone={getAvailabilityTone(availState)}>
                {item.availability?.label || 'Free today'}
              </Badge>
            </div>

            {item.description && (
              <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed">
                {item.description}
              </p>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-gray-100 text-sm">
              <div>
                <dt className="text-xs text-gray-500">Owner</dt>
                <dd className="font-medium text-gray-900 mt-0.5">
                  {item.ownerId?.name || 'Member'}{' '}
                  <span className="text-xs text-gray-500 font-normal">
                    {item.ownerTrust?.averageRating != null
                      ? `★ ${item.ownerTrust.averageRating} (${item.ownerTrust.reviewCount})`
                      : '(New)'}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Pickup Location</dt>
                <dd className="font-medium text-gray-900 mt-0.5">
                  {item.location || 'Not specified'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Max Borrow Duration</dt>
                <dd className="font-medium text-gray-900 mt-0.5">
                  {item.maxDays} {item.maxDays === 1 ? 'day' : 'days'}
                </dd>
              </div>
            </dl>
          </div>
        </Card>

        <Card className="lg:col-span-1 p-5 space-y-4">
          {isOwner ? (
            <div className="space-y-3">
              <h2 className="font-semibold text-base text-gray-900">Manage Listing</h2>
              <Link
                to={`/items/${item._id}/edit`}
                className="w-full inline-flex items-center justify-center px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                Edit Item
              </Link>
              <Button
                type="button"
                variant="dangerOutline"
                onClick={() => setConfirmDeleteOpen(true)}
                className="w-full"
              >
                Remove Item
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {queueEntry && (
                <div className="p-3 rounded-lg border border-blue-200 bg-blue-50 text-xs text-blue-900 space-y-1.5">
                  <p className="font-medium">
                    {queueEntry.status === 'OFFERED'
                      ? "It's your turn! Go to Dashboard -> My queues to accept or decline."
                      : `You are #${queueEntry.position || 1} in the waiting queue.`}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <Link to="/dashboard" className="font-semibold underline">
                      View in Dashboard
                    </Link>
                    <button
                      type="button"
                      disabled={joiningQueue}
                      onClick={handleLeaveQueue}
                      className="text-red-700 font-medium underline disabled:opacity-50"
                    >
                      {joiningQueue ? 'Leaving...' : 'Leave queue'}
                    </button>
                  </div>
                </div>
              )}

              {availState !== 'FREE' ? (
                <div className="space-y-3">
                  <h2 className="font-semibold text-base text-gray-900">Currently Taken</h2>
                  <p className="text-xs text-gray-600">
                    Join the waiting queue to get notified first when this item is returned.
                  </p>
                  {!queueEntry && (
                    <Button
                      type="button"
                      variant="primary"
                      loading={joiningQueue}
                      onClick={handleJoinQueue}
                      className="w-full"
                    >
                      Join queue
                    </Button>
                  )}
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
                <form onSubmit={handleRequest} noValidate className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold text-base text-gray-900">Request to Borrow</h2>
                    <span className="text-xs text-gray-500">Max {item.maxDays} days</span>
                  </div>

                  <div>
                    <label
                      htmlFor="req-start"
                      className="block text-xs font-medium text-gray-700 mb-1"
                    >
                      Start Date
                    </label>
                    <input
                      id="req-start"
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
                    <label
                      htmlFor="req-end"
                      className="block text-xs font-medium text-gray-700 mb-1"
                    >
                      End Date
                    </label>
                    <input
                      id="req-end"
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
                      <span
                        className={`font-semibold ${
                          days > item.maxDays ? 'text-red-600' : 'text-gray-900'
                        }`}
                      >
                        {days} {days === 1 ? 'day' : 'days'}
                      </span>{' '}
                      (limit: {item.maxDays})
                    </p>
                    {dateError && <p className="text-xs text-red-600 mt-1">{dateError}</p>}
                  </div>

                  <div>
                    <label
                      htmlFor="req-message"
                      className="block text-xs font-medium text-gray-700 mb-1"
                    >
                      Message (optional)
                    </label>
                    <textarea
                      id="req-message"
                      rows={2}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Pickup time or purpose..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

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
                    {inKit ? 'In kit' : 'Add to kit'}
                  </Button>
                </form>
              )}
            </div>
          )}
        </Card>
      </div>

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
