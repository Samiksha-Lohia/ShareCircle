import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Mail, MapPin, Phone, Star } from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Avatar from '../components/ui/Avatar.jsx';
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
    <div className="max-w-4xl mx-auto space-y-6">
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={user?.name || 'Member'} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-ink">{user?.name}</h1>
                <Badge tone="teal" icon={MapPin}>
                  {user?.communityCode}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted mt-1.5">
                <span className="inline-flex items-center gap-1.5 break-all">
                  <Mail className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  {user?.email}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  {user?.phone}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Karma Points</span>
            <Award className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-primary">{user?.karma ?? 0}</div>
          <p className="text-xs text-muted">+10 lending, +5 on-time return</p>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Average Rating</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-ink">
            {loading
              ? '...'
              : trust?.isNew
                ? 'New'
                : trust?.averageRating != null
                  ? trust.averageRating
                  : 'New'}
          </div>
          <p className="text-xs text-muted">
            {!loading && trust?.reviewCount > 0
              ? `Across ${trust.reviewCount} ${trust.reviewCount === 1 ? 'review' : 'reviews'}`
              : 'No ratings yet'}
          </p>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>On-time Return %</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-ink">
            {loading
              ? '...'
              : trust?.onTimeReturnPct != null
                ? `${trust.onTimeReturnPct}%`
                : 'N/A'}
          </div>
          <p className="text-xs text-muted">
            {!loading ? `${trust?.completedLoans ?? 0} completed loans` : 'Loading...'}
          </p>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-ink">Reviews Received</h2>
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
              <Card key={rv._id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={rv.reviewerId?.name || 'Member'} size="sm" />
                    <span className="font-semibold text-sm text-ink">
                      {rv.reviewerId?.name || 'Member'}
                      {rv.requestId?.itemId?.name ? (
                        <span className="font-normal text-muted">
                          {' '}
                          &middot; {rv.requestId.itemId.name}
                        </span>
                      ) : null}
                    </span>
                  </div>
                  <div
                    className="inline-flex items-center gap-0.5"
                    aria-label={`${rv.stars} out of 5 stars`}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= rv.stars
                            ? 'text-amber-500 fill-amber-500'
                            : 'text-stone-300'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>
                {rv.comment && <p className="text-sm text-ink leading-relaxed">{rv.comment}</p>}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
