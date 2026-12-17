import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { getInclusiveDays, getTodayIST } from '../utils/date.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge, { getAvailabilityTone, getStatusTone } from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ListSkeleton } from '../components/ui/Skeleton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const PROGRESS_STEPS = [
  { key: 'PENDING', label: 'Requested' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'BORROWED', label: 'Borrowed' },
  { key: 'RETURN_SENT', label: 'Returned' },
  { key: 'COMPLETED', label: 'Completed' },
];

const STEP_INDEX = {
  PENDING: 0,
  APPROVED: 1,
  BORROWED: 2,
  RETURN_SENT: 3,
  COMPLETED: 4,
};

function formatCountdown(expiresAt, nowMs) {
  if (!expiresAt) return '00:00';
  const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  const mins = String(Math.floor(diffSec / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function LoanProgress({ status, isOverdue }) {
  if (status === 'REJECTED' || status === 'CANCELLED') {
    return null;
  }
  const activeIdx = STEP_INDEX[status];
  if (activeIdx === undefined && status !== 'DISPUTED') return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] pt-1">
      {PROGRESS_STEPS.map((step, idx) => {
        const isCurrent = status === step.key;
        const isDone = activeIdx !== undefined && idx < activeIdx;
        const toneClass =
          status === 'DISPUTED' || (isOverdue && isCurrent)
            ? isCurrent
              ? 'text-red-700 font-semibold'
              : 'text-gray-400'
            : isCurrent
              ? 'text-teal-700 font-semibold'
              : isDone
                ? 'text-gray-800 font-medium'
                : 'text-gray-400';

        return (
          <span key={step.key} className="inline-flex items-center gap-1.5">
            <span className={toneClass}>{step.label}</span>
            {idx < PROGRESS_STEPS.length - 1 && (
              <span className="text-gray-300" aria-hidden="true">
                &rsaquo;
              </span>
            )}
          </span>
        );
      })}
      {status === 'DISPUTED' && (
        <span className="text-red-700 font-semibold ml-1">(Disputed)</span>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { showToast } = useToast();
  const today = getTodayIST();

  const [tab, setTab] = useState('incoming');
  const [incoming, setIncoming] = useState([]);
  const [borrowings, setBorrowings] = useState([]);
  const [myItems, setMyItems] = useState([]);
  const [myQueues, setMyQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());

  const [confirmAction, setConfirmAction] = useState(null);

  const [acceptingId, setAcceptingId] = useState(null);
  const [acceptStart, setAcceptStart] = useState(today);
  const [acceptEnd, setAcceptEnd] = useState(today);
  const [acceptMessage, setAcceptMessage] = useState('');

  const [reviewingId, setReviewingId] = useState(null);
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [inRes, borRes, itemRes, queueRes] = await Promise.all([
        api.get('/requests/incoming'),
        api.get('/requests/mine'),
        api.get('/items/mine'),
        api.get('/queues/mine'),
      ]);
      setIncoming(inRes.data.requests || []);
      setBorrowings(borRes.data.requests || []);
      setMyItems(itemRes.data.items || []);
      setMyQueues(queueRes.data.entries || []);
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const hasOffer = myQueues.some((q) => q.status === 'OFFERED');
    if (!hasOffer) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [myQueues]);

  const handleTransition = async (requestId, status, successMsg) => {
    setBusyId(requestId);
    try {
      await api.patch(`/requests/${requestId}/status`, { status });
      showToast(successMsg, 'success');
      setConfirmAction(null);
      await fetchAll();
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleLeaveQueue = async (entry) => {
    const itemId = entry.itemId?._id || entry.itemId;
    setBusyId(entry._id);
    try {
      await api.delete(`/items/${itemId}/queue`);
      showToast('Left queue', 'success');
      await fetchAll();
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeclineOffer = async (entryId) => {
    setBusyId(entryId);
    try {
      await api.post(`/queues/${entryId}/decline`);
      showToast('Offer declined', 'success');
      await fetchAll();
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleAcceptSubmit = async (e, entryId) => {
    e.preventDefault();
    setBusyId(entryId);
    try {
      await api.post(`/queues/${entryId}/accept`, {
        startDate: acceptStart,
        endDate: acceptEnd,
        message: acceptMessage,
      });
      showToast('Offer accepted and request sent', 'success');
      setAcceptingId(null);
      setAcceptMessage('');
      await fetchAll();
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewSubmit = async (e, requestId) => {
    e.preventDefault();
    setBusyId(requestId);
    try {
      await api.post('/reviews', {
        requestId,
        stars: Number(reviewStars),
        comment: reviewComment,
      });
      showToast('Review submitted', 'success');
      setReviewingId(null);
      setReviewStars(5);
      setReviewComment('');
      await fetchAll();
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const triggerAction = (reqId, act) => {
    if (act.confirm) {
      setConfirmAction({
        requestId: reqId,
        status: act.status,
        msg: act.msg,
        title: act.confirmTitle,
        body: act.confirmBody,
        confirmLabel: act.label,
      });
    } else {
      handleTransition(reqId, act.status, act.msg);
    }
  };

  const renderRequestRow = (req, role) => {
    const otherParty = role === 'owner' ? req.borrowerId : req.ownerId;
    const days = getInclusiveDays(req.startDate, req.endDate);
    const isBusy = busyId === req._id;

    const actions = [];
    if (role === 'owner') {
      if (req.status === 'PENDING') {
        actions.push({ label: 'Approve', status: 'APPROVED', msg: 'Request approved', variant: 'primary' });
        actions.push({
          label: 'Reject',
          status: 'REJECTED',
          msg: 'Request rejected',
          variant: 'dangerOutline',
          confirm: true,
          confirmTitle: 'Reject this request?',
          confirmBody: 'The borrower will be notified that their request was declined.',
        });
      } else if (req.status === 'APPROVED') {
        actions.push({ label: 'Handed over', status: 'BORROWED', msg: 'Marked as handed over', variant: 'primary' });
        actions.push({
          label: 'Cancel',
          status: 'CANCELLED',
          msg: 'Booking cancelled',
          variant: 'secondary',
          confirm: true,
          confirmTitle: 'Cancel approved booking?',
          confirmBody: 'This will cancel the booking and notify the next person in the queue if any.',
        });
      } else if (req.status === 'BORROWED' && req.isOverdue) {
        actions.push({
          label: 'Report not returned',
          status: 'DISPUTED',
          msg: 'Dispute reported',
          variant: 'danger',
          confirm: true,
          confirmTitle: 'Report item not returned?',
          confirmBody: 'This marks the overdue loan as disputed.',
        });
      } else if (req.status === 'RETURN_SENT') {
        actions.push({ label: 'Confirm return', status: 'COMPLETED', msg: 'Return confirmed', variant: 'primary' });
        actions.push({
          label: 'Report a problem',
          status: 'DISPUTED',
          msg: 'Problem reported',
          variant: 'dangerOutline',
          confirm: true,
          confirmTitle: 'Report a return problem?',
          confirmBody: 'This will mark the transaction as disputed until you resolve it.',
        });
      } else if (req.status === 'DISPUTED') {
        actions.push({ label: 'Mark resolved', status: 'COMPLETED', msg: 'Dispute marked resolved', variant: 'primary' });
      }
    } else {
      if (req.status === 'PENDING') {
        actions.push({
          label: 'Cancel',
          status: 'CANCELLED',
          msg: 'Request cancelled',
          variant: 'secondary',
          confirm: true,
          confirmTitle: 'Cancel your request?',
          confirmBody: 'Are you sure you want to withdraw this borrow request?',
        });
      } else if (req.status === 'APPROVED') {
        actions.push({
          label: 'Cancel',
          status: 'CANCELLED',
          msg: 'Booking cancelled',
          variant: 'secondary',
          confirm: true,
          confirmTitle: 'Cancel approved booking?',
          confirmBody: 'This will cancel your approved booking.',
        });
      } else if (req.status === 'BORROWED') {
        actions.push({ label: 'I returned it', status: 'RETURN_SENT', msg: 'Marked as returned', variant: 'primary' });
      }
    }

    return (
      <Card
        key={req._id}
        className={`p-4 space-y-2.5 ${req.isOverdue ? 'border-red-300 bg-red-50/60' : ''}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {req.itemId ? (
              <Link
                to={`/items/${req.itemId._id}`}
                className="font-semibold text-base text-gray-900 hover:text-teal-700"
              >
                {req.itemId.name}
              </Link>
            ) : (
              <span className="font-semibold text-base text-gray-900">Item</span>
            )}
            <p className="text-xs text-gray-600 mt-0.5">
              {req.startDate} to {req.endDate} ({days} {days === 1 ? 'day' : 'days'}) &middot;{' '}
              {role === 'owner' ? 'Borrower' : 'Owner'}: {otherParty?.name || 'Member'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {req.isOverdue && <Badge tone="red">OVERDUE</Badge>}
            <Badge tone={getStatusTone(req.status, req.isOverdue)}>{req.status}</Badge>
          </div>
        </div>

        <LoanProgress status={req.status} isOverdue={req.isOverdue} />

        {req.message && (
          <p className="text-xs text-gray-700 bg-gray-50 p-2.5 rounded-lg border border-gray-100">
            &ldquo;{req.message}&rdquo;
          </p>
        )}

        {(otherParty?.phone || otherParty?.email) && (
          <p className="text-xs text-gray-700 break-all">
            Contact: <span className="font-medium">{otherParty.phone}</span> &middot;{' '}
            <span className="font-medium">{otherParty.email}</span>
          </p>
        )}

        {role === 'owner' && req.borrowerTrust && (
          <p className="text-xs text-gray-600">
            Borrower trust:{' '}
            {req.borrowerTrust.isNew ? (
              <span className="font-medium">New</span>
            ) : (
              <span className="font-medium">
                {req.borrowerTrust.averageRating != null
                  ? `★ ${req.borrowerTrust.averageRating}`
                  : 'No ratings'}{' '}
                &middot; {req.borrowerTrust.completedLoans} loans
                {req.borrowerTrust.onTimeReturnPct != null
                  ? ` · ${req.borrowerTrust.onTimeReturnPct}% on-time`
                  : ''}
              </span>
            )}
          </p>
        )}

        {(actions.length > 0 || (req.status === 'COMPLETED' && !req.hasReviewed)) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {actions.map((act) => (
              <Button
                key={act.status}
                type="button"
                size="sm"
                variant={act.variant}
                loading={isBusy}
                onClick={() => triggerAction(req._id, act)}
              >
                {act.label}
              </Button>
            ))}
            {req.status === 'COMPLETED' && !req.hasReviewed && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isBusy}
                onClick={() => {
                  if (reviewingId === req._id) {
                    setReviewingId(null);
                  } else {
                    setReviewingId(req._id);
                    setReviewStars(5);
                    setReviewComment('');
                  }
                }}
              >
                {reviewingId === req._id ? 'Close review' : 'Leave review'}
              </Button>
            )}
          </div>
        )}

        {req.status === 'COMPLETED' && req.hasReviewed && (
          <p className="text-xs text-green-700 font-medium">Review submitted</p>
        )}

        {reviewingId === req._id && (
          <form
            onSubmit={(e) => handleReviewSubmit(e, req._id)}
            className="pt-3 border-t border-gray-100 space-y-2.5"
          >
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor={`stars-${req._id}`} className="text-xs font-medium text-gray-700">
                Rating
              </label>
              <select
                id={`stars-${req._id}`}
                value={reviewStars}
                onChange={(e) => setReviewStars(Number(e.target.value))}
                className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={s}>
                    {s} {s === 1 ? 'star' : 'stars'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`comment-${req._id}`} className="sr-only">
                Review comment
              </label>
              <input
                id={`comment-${req._id}`}
                type="text"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Optional comment..."
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <Button type="submit" size="sm" loading={isBusy}>
              Submit Review
            </Button>
          </form>
        )}
      </Card>
    );
  };

  const tabs = [
    { key: 'incoming', label: 'Incoming requests', count: incoming.length },
    { key: 'borrowings', label: 'My borrowings', count: borrowings.length },
    { key: 'items', label: 'My items', count: myItems.length },
    { key: 'queues', label: 'My queues', count: myQueues.length },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 ${
              tab === t.key
                ? 'bg-teal-700 text-white'
                : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
            }`}
          >
            {t.label}{' '}
            <span
              className={`ml-1 text-xs ${
                tab === t.key ? 'text-teal-100' : 'text-gray-500'
              }`}
            >
              ({t.count})
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <ListSkeleton count={3} />
      ) : tab === 'incoming' ? (
        incoming.length === 0 ? (
          <EmptyState
            message="No incoming borrow requests yet."
            actionLabel="Add an item to lend"
            actionTo="/items/new"
          />
        ) : (
          <div className="space-y-3">
            {incoming.map((req) => renderRequestRow(req, 'owner'))}
          </div>
        )
      ) : tab === 'borrowings' ? (
        borrowings.length === 0 ? (
          <EmptyState
            message="No borrowings yet. Browse items"
            actionLabel="Browse items"
            actionTo="/browse"
          />
        ) : (
          <div className="space-y-3">
            {borrowings.map((req) => renderRequestRow(req, 'borrower'))}
          </div>
        )
      ) : tab === 'items' ? (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Link
              to="/items/new"
              className="px-4 py-2 bg-teal-700 text-white rounded-lg text-sm font-medium hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              + Add Item
            </Link>
          </div>
          {myItems.length === 0 ? (
            <EmptyState
              message="You haven't listed any items yet."
              actionLabel="Lend your first item"
              actionTo="/items/new"
            />
          ) : (
            <div className="space-y-2.5">
              {myItems.map((item) => (
                <Card
                  key={item._id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      to={`/items/${item._id}`}
                      className="font-semibold text-gray-900 hover:text-teal-700"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {item.category} &middot; {item.condition}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={getAvailabilityTone(item.availability?.state)}>
                      {item.availability?.label || 'Free today'}
                    </Badge>
                    <Link
                      to={`/items/${item._id}/edit`}
                      className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Edit
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : myQueues.length === 0 ? (
        <EmptyState
          message="You are not in any waiting queues."
          actionLabel="Browse items"
          actionTo="/browse"
        />
      ) : (
        <div className="space-y-3">
          {myQueues.map((entry) => {
            const isBusy = busyId === entry._id;
            const isAccepting = acceptingId === entry._id;
            const item = entry.itemId;

            return (
              <Card key={entry._id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    {item ? (
                      <Link
                        to={`/items/${item._id}`}
                        className="font-semibold text-gray-900 hover:text-teal-700"
                      >
                        {item.name}
                      </Link>
                    ) : (
                      <span className="font-semibold text-gray-900">Item</span>
                    )}
                    {entry.status === 'WAITING' && entry.position && (
                      <p className="text-xs text-gray-700 mt-0.5 font-medium">
                        You are #{entry.position} in queue
                      </p>
                    )}
                    {entry.status === 'OFFERED' && (
                      <p className="text-xs text-blue-800 mt-0.5 font-medium">
                        It&apos;s your turn! Expires in{' '}
                        {formatCountdown(entry.offerExpiresAt, nowMs)}
                      </p>
                    )}
                    {entry.reason && (
                      <p className="text-xs text-red-700 mt-0.5">{entry.reason}</p>
                    )}
                  </div>

                  <Badge tone={getStatusTone(entry.status)}>{entry.status}</Badge>
                </div>

                {entry.isOpen && (
                  <div className="flex flex-wrap gap-2">
                    {entry.status === 'OFFERED' && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          disabled={isBusy}
                          onClick={() => {
                            if (isAccepting) {
                              setAcceptingId(null);
                            } else {
                              setAcceptingId(entry._id);
                              setAcceptStart(today);
                              setAcceptEnd(today);
                              setAcceptMessage('');
                            }
                          }}
                        >
                          {isAccepting ? 'Close' : 'Accept'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          loading={isBusy}
                          onClick={() => handleDeclineOffer(entry._id)}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="dangerOutline"
                      loading={isBusy}
                      onClick={() => handleLeaveQueue(entry)}
                    >
                      Leave
                    </Button>
                  </div>
                )}

                {isAccepting && entry.status === 'OFFERED' && (
                  <form
                    onSubmit={(e) => handleAcceptSubmit(e, entry._id)}
                    className="pt-3 border-t border-gray-100 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`acc-start-${entry._id}`}
                          className="block text-xs font-medium text-gray-700 mb-1"
                        >
                          Start Date
                        </label>
                        <input
                          id={`acc-start-${entry._id}`}
                          type="date"
                          required
                          min={today}
                          value={acceptStart}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAcceptStart(val);
                            if (acceptEnd < val) setAcceptEnd(val);
                          }}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`acc-end-${entry._id}`}
                          className="block text-xs font-medium text-gray-700 mb-1"
                        >
                          End Date
                        </label>
                        <input
                          id={`acc-end-${entry._id}`}
                          type="date"
                          required
                          min={acceptStart || today}
                          value={acceptEnd}
                          onChange={(e) => setAcceptEnd(e.target.value)}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor={`acc-msg-${entry._id}`}
                        className="block text-xs font-medium text-gray-700 mb-1"
                      >
                        Message (optional)
                      </label>
                      <input
                        id={`acc-msg-${entry._id}`}
                        type="text"
                        value={acceptMessage}
                        onChange={(e) => setAcceptMessage(e.target.value)}
                        placeholder="Pickup details..."
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <Button type="submit" size="sm" loading={isBusy}>
                      Confirm &amp; Send Request
                    </Button>
                  </form>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(confirmAction)}
        title={confirmAction?.title || 'Confirm action'}
        message={confirmAction?.body || ''}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
        loading={Boolean(confirmAction && busyId === confirmAction.requestId)}
        onConfirm={() =>
          handleTransition(
            confirmAction.requestId,
            confirmAction.status,
            confirmAction.msg
          )
        }
        onClose={() => setConfirmAction(null)}
      />
    </div>
  );
}
