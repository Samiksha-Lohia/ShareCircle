import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  Mail,
  Phone,
  Plus,
  ShieldAlert,
  Star,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { getInclusiveDays, getTodayIST } from '../utils/date.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge, { getAvailabilityTone, getStatusTone } from '../components/ui/Badge.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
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

function LoanStepper({ status, isOverdue }) {
  if (status === 'REJECTED' || status === 'CANCELLED') return null;
  const activeIdx = STEP_INDEX[status];
  if (activeIdx === undefined && status !== 'DISPUTED') return null;
  const isAlert = status === 'DISPUTED' || isOverdue;

  return (
    <div className="pt-2 pb-1">
      <div className="flex items-center justify-between gap-1">
        {PROGRESS_STEPS.map((step, idx) => {
          const isDone = activeIdx !== undefined && idx < activeIdx;
          const isCurrent = status === step.key;

          return (
            <div key={step.key} className="flex-1 flex items-center last:flex-none">
              <div className="flex flex-col items-center gap-1 min-w-[44px]">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border transition-colors ${
                    isAlert && isCurrent
                      ? 'bg-red-600 text-white border-red-600'
                      : isDone || (status === 'COMPLETED' && isCurrent)
                        ? 'bg-primary text-white border-primary'
                        : isCurrent
                          ? 'bg-primary-soft text-primary border-primary'
                          : 'bg-stone-100 text-stone-400 border-border'
                  }`}
                >
                  {isDone || (status === 'COMPLETED' && isCurrent) ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span
                  className={`text-[10px] sm:text-[11px] text-center leading-tight ${
                    isAlert && isCurrent
                      ? 'text-red-700 font-semibold'
                      : isCurrent
                        ? 'text-primary font-semibold'
                        : isDone
                          ? 'text-ink font-medium'
                          : 'text-stone-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {idx < PROGRESS_STEPS.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-1 -mt-4 ${
                    activeIdx !== undefined && idx < activeIdx ? 'bg-primary' : 'bg-stone-200'
                  }`}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>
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
    const isAlert = req.isOverdue || req.status === 'DISPUTED';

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
        className={`p-5 space-y-3.5 ${
          isAlert ? 'border-red-300 bg-red-50/50 ring-1 ring-red-200' : ''
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <Avatar name={otherParty?.name || 'Member'} />
            <div className="min-w-0">
              {req.itemId ? (
                <Link
                  to={`/items/${req.itemId._id}`}
                  className="font-bold text-base text-ink hover:text-primary transition-colors"
                >
                  {req.itemId.name}
                </Link>
              ) : (
                <span className="font-bold text-base text-ink">Item</span>
              )}
              <p className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted mt-0.5">
                <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {req.startDate} to {req.endDate} ({days} {days === 1 ? 'day' : 'days'})
                </span>
                <span>&middot;</span>
                <span>
                  {role === 'owner' ? 'Borrower' : 'Owner'}:{' '}
                  <strong className="text-ink">{otherParty?.name || 'Member'}</strong>
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {req.isOverdue && (
              <Badge tone="red" icon={AlertTriangle}>
                OVERDUE
              </Badge>
            )}
            <Badge tone={getStatusTone(req.status, req.isOverdue)}>{req.status}</Badge>
          </div>
        </div>

        <LoanStepper status={req.status} isOverdue={req.isOverdue} />

        {req.message && (
          <p className="text-xs text-ink bg-stone-50 p-3 rounded-xl border border-border">
            &ldquo;{req.message}&rdquo;
          </p>
        )}

        {(otherParty?.phone || otherParty?.email) && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-ink bg-primary-soft/40 px-3.5 py-2 rounded-xl border border-teal-200">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Phone className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              {otherParty.phone}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium break-all">
              <Mail className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              {otherParty.email}
            </span>
          </div>
        )}

        {role === 'owner' && req.borrowerTrust && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Borrower trust:</span>
            {req.borrowerTrust.isNew ? (
              <span className="px-2 py-0.5 rounded-full bg-stone-100 text-ink font-medium">
                New
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                {req.borrowerTrust.averageRating != null && (
                  <span className="inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                    {req.borrowerTrust.averageRating}
                  </span>
                )}
                <span>&middot; {req.borrowerTrust.completedLoans} loans</span>
                {req.borrowerTrust.onTimeReturnPct != null && (
                  <span>&middot; {req.borrowerTrust.onTimeReturnPct}% on-time</span>
                )}
              </span>
            )}
          </div>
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
          <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Review submitted</span>
          </p>
        )}

        {reviewingId === req._id && (
          <form
            onSubmit={(e) => handleReviewSubmit(e, req._id)}
            className="pt-3 border-t border-border space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Select
                id={`stars-${req._id}`}
                label="Rating"
                value={reviewStars}
                onChange={(e) => setReviewStars(Number(e.target.value))}
              >
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={s}>
                    {s} {s === 1 ? 'star' : 'stars'}
                  </option>
                ))}
              </Select>
              <div className="sm:col-span-2">
                <Input
                  id={`comment-${req._id}`}
                  label="Comment (optional)"
                  type="text"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="How did the handoff go?"
                />
              </div>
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
    { key: 'incoming', label: 'Incoming', count: incoming.length },
    { key: 'borrowings', label: 'Borrowings', count: borrowings.length },
    { key: 'items', label: 'My items', count: myItems.length },
    { key: 'queues', label: 'Queues', count: myQueues.length },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Track your lending requests, active borrows, listed items, and queue turns."
      />

      <div
        className="inline-flex flex-wrap gap-1.5 p-1.5 bg-stone-100 rounded-2xl border border-border"
        role="tablist"
        aria-label="Dashboard sections"
      >
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active ? 'bg-surface text-ink border border-border' : 'text-muted hover:text-ink'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  active ? 'bg-primary text-white' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <ListSkeleton count={3} />
      ) : tab === 'incoming' ? (
        incoming.length === 0 ? (
          <EmptyState
            message="No incoming borrow requests yet."
            actionLabel="Lend an item"
            actionTo="/items/new"
          />
        ) : (
          <div className="space-y-4">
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
          <div className="space-y-4">
            {borrowings.map((req) => renderRequestRow(req, 'borrower'))}
          </div>
        )
      ) : tab === 'items' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Link
              to="/items/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Item</span>
            </Link>
          </div>
          {myItems.length === 0 ? (
            <EmptyState
              message="You haven't listed any items yet."
              actionLabel="Lend your first item"
              actionTo="/items/new"
            />
          ) : (
            <div className="space-y-3">
              {myItems.map((item) => (
                <Card
                  key={item._id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      to={`/items/${item._id}`}
                      className="font-bold text-ink hover:text-primary"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-muted mt-0.5">
                      {item.category} &middot; {item.condition}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Badge tone={getAvailabilityTone(item.availability?.state)}>
                      {item.availability?.label || 'Free today'}
                    </Badge>
                    <Link
                      to={`/items/${item._id}/edit`}
                      className="px-4 py-2 min-h-[38px] inline-flex items-center rounded-full border border-border bg-surface text-xs font-medium text-ink hover:bg-stone-100"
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
        <div className="space-y-4">
          {myQueues.map((entry) => {
            const isBusy = busyId === entry._id;
            const isAccepting = acceptingId === entry._id;
            const item = entry.itemId;

            return (
              <Card
                key={entry._id}
                className={`p-5 space-y-4 ${
                  entry.status === 'OFFERED' ? 'border-sky-300 bg-sky-50/40' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    {item ? (
                      <Link
                        to={`/items/${item._id}`}
                        className="font-bold text-base text-ink hover:text-primary"
                      >
                        {item.name}
                      </Link>
                    ) : (
                      <span className="font-bold text-base text-ink">Item</span>
                    )}
                    {entry.status === 'WAITING' && entry.position && (
                      <p className="text-xs text-muted mt-1 font-medium">
                        You are <strong className="text-ink">#{entry.position}</strong> in queue
                      </p>
                    )}
                    {entry.reason && (
                      <p className="inline-flex items-center gap-1.5 text-xs text-red-700 mt-1">
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{entry.reason}</span>
                      </p>
                    )}
                  </div>

                  <Badge tone={getStatusTone(entry.status)}>{entry.status}</Badge>
                </div>

                {entry.status === 'OFFERED' && (
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 text-sm font-semibold text-sky-950">
                      <Clock className="w-4 h-4 text-sky-700" aria-hidden="true" />
                      <span>It&apos;s your turn! Respond before the offer expires.</span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-surface border border-sky-300 font-mono text-sm font-bold text-sky-900">
                      {formatCountdown(entry.offerExpiresAt, nowMs)}
                    </span>
                  </div>
                )}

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
                    className="pt-3 border-t border-border space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id={`acc-start-${entry._id}`}
                        label="Start Date"
                        type="date"
                        required
                        min={today}
                        value={acceptStart}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAcceptStart(val);
                          if (acceptEnd < val) setAcceptEnd(val);
                        }}
                      />
                      <Input
                        id={`acc-end-${entry._id}`}
                        label="End Date"
                        type="date"
                        required
                        min={acceptStart || today}
                        value={acceptEnd}
                        onChange={(e) => setAcceptEnd(e.target.value)}
                      />
                    </div>
                    <Input
                      id={`acc-msg-${entry._id}`}
                      label="Message (optional)"
                      type="text"
                      value={acceptMessage}
                      onChange={(e) => setAcceptMessage(e.target.value)}
                      placeholder="Pickup details..."
                    />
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
