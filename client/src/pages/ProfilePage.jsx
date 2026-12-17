import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import { ListSkeleton } from '../components/ui/Skeleton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [trust, setTrust] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setLoading(true);
      try {
        const [meRes, revRes] = await Promise.all([
          api.get('/auth/me'),
          api.get('/reviews/mine'),
        ]);
        if (active) {
          setUser(meRes.data.user);
          setTrust(revRes.data.trust);
          setReviews(revRes.data.reviews || []);
        }
      } catch (err) {
        if (active) showToast(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [setUser, showToast]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="text-xs font-medium text-gray-500">Karma</div>
          <div className="text-2xl font-bold text-teal-700 mt-1">{user?.karma ?? 0}</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-gray-500">Average Rating</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">
            {loading
              ? '...'
              : trust?.isNew
                ? 'New'
                : trust?.averageRating != null
                  ? `★ ${trust.averageRating}`
                  : 'New'}
          </div>
          {!loading && trust?.reviewCount > 0 && (
            <p className="text-xs text-gray-500 mt-0.5">
              {trust.reviewCount} {trust.reviewCount === 1 ? 'review' : 'reviews'}
            </p>
          )}
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-gray-500">On-time Return %</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">
            {loading
              ? '...'
              : trust?.onTimeReturnPct != null
                ? `${trust.onTimeReturnPct}%`
                : 'N/A'}
          </div>
          {!loading && (
            <p className="text-xs text-gray-500 mt-0.5">
              {trust?.completedLoans ?? 0} completed loans
            </p>
          )}
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-lg font-bold text-gray-900">Account Details</h1>
          <Badge tone="green">{user?.communityCode}</Badge>
        </div>
        <dl className="space-y-2.5 text-sm">
          <div className="flex justify-between py-1.5 border-b border-gray-100 gap-3">
            <dt className="text-gray-500">Name</dt>
            <dd className="font-medium text-gray-900 text-right">{user?.name}</dd>
          </div>
          <div className="flex justify-between py-1.5 border-b border-gray-100 gap-3">
            <dt className="text-gray-500">Email</dt>
            <dd className="font-medium text-gray-900 text-right break-all">{user?.email}</dd>
          </div>
          <div className="flex justify-between py-1.5 gap-3">
            <dt className="text-gray-500">Phone</dt>
            <dd className="font-medium text-gray-900 text-right">{user?.phone}</dd>
          </div>
        </dl>
      </Card>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-gray-900">Reviews Received</h2>
        {loading ? (
          <ListSkeleton count={2} />
        ) : reviews.length === 0 ? (
          <EmptyState
            message="No reviews received yet. Lend or borrow items to build your trust score."
            actionLabel="Browse items"
            actionTo="/browse"
          />
        ) : (
          <div className="space-y-3">
            {reviews.map((rv) => (
              <Card key={rv._id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-sm text-gray-900">
                    {rv.reviewerId?.name || 'Member'}
                    {rv.requestId?.itemId?.name ? ` · ${rv.requestId.itemId.name}` : ''}
                  </span>
                  <Badge tone="amber">
                    {'★'.repeat(rv.stars)}{'☆'.repeat(5 - rv.stars)}
                  </Badge>
                </div>
                {rv.comment && <p className="text-sm text-gray-700">{rv.comment}</p>}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
