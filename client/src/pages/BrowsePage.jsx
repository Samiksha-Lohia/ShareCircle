import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calculator,
  Check,
  Dumbbell,
  Handshake,
  Laptop,
  LayoutGrid,
  MapPin,
  Plus,
  Search,
  Shapes,
  Star,
  Wrench,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES } from '../utils/constants.js';
import ItemImage from '../components/ItemImage.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge, { getAvailabilityTone } from '../components/ui/Badge.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import { CardGridSkeleton } from '../components/ui/Skeleton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const CATEGORY_ICONS = {
  All: LayoutGrid,
  Books: BookOpen,
  'Calculators and Stationery': Calculator,
  Tools: Wrench,
  'Sports Equipment': Dumbbell,
  'Electronic Accessories': Laptop,
  Other: Shapes,
};

export default function BrowsePage() {
  const { user } = useAuth();
  const { cartItemIds, addToCart } = useCart();
  const { showToast } = useToast();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [items, setItems] = useState([]);
  const [completedShares, setCompletedShares] = useState(0);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    async function fetchItems() {
      setLoading(true);
      try {
        const params = {};
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (category !== 'All') params.category = category;
        const res = await api.get('/items', { params });
        if (active) {
          setItems(res.data.items || []);
          setCompletedShares(res.data.completedShares ?? 0);
        }
      } catch (err) {
        if (active) showToast(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchItems();
    return () => {
      active = false;
    };
  }, [debouncedSearch, category, showToast]);

  const handleAddToKit = async (itemId) => {
    setAddingId(itemId);
    try {
      await addToCart(itemId);
      showToast('Added to kit', 'success');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setAddingId(null);
    }
  };

  const chipCategories = ['All', ...CATEGORIES];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Neighbourhood Shelf"
        subtitle="Borrow what you need for a few days from neighbours you trust."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone="teal" icon={Handshake}>
              {completedShares} successful {completedShares === 1 ? 'share' : 'shares'}
            </Badge>
            <Link
              to="/items/new"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Lend an Item</span>
            </Link>
          </div>
        }
      />

      <div className="relative">
        <label htmlFor="browse-search" className="sr-only">
          Search items
        </label>
        <Search
          className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id="browse-search"
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search calculators, lab manuals, rackets, tools, or hostel..."
          className="w-full pl-11 pr-4 py-3 min-h-[48px] bg-surface border border-border rounded-2xl text-sm text-ink placeholder:text-stone-400 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
      </div>

      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Item categories"
      >
        {chipCategories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat] || Shapes;
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-full text-xs font-medium border whitespace-nowrap shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface text-muted border-border hover:bg-stone-100 hover:text-ink'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{cat}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <CardGridSkeleton count={6} />
      ) : items.length === 0 ? (
        <EmptyState
          message="No items match your search in this community."
          actionLabel="Lend an item"
          actionTo="/items/new"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const isOwner = user && item.ownerId?._id === user._id;
            const inKit = cartItemIds.has(item._id);
            const availState = item.availability?.state || 'FREE';

            return (
              <Card key={item._id} className="overflow-hidden flex flex-col h-full">
                <Link to={`/items/${item._id}`} className="relative block aspect-[4/3] overflow-hidden">
                  <ItemImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 right-3">
                    <Badge tone={getAvailabilityTone(availState)}>
                      {item.availability?.label || 'Free today'}
                    </Badge>
                  </div>
                </Link>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <Link
                      to={`/items/${item._id}`}
                      className="font-bold text-base text-ink hover:text-primary line-clamp-1 transition-colors duration-150"
                    >
                      {item.name}
                    </Link>
                    <p className="inline-flex items-center gap-1.5 text-xs text-muted">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.location || 'Location not specified'}</span>
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-border">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={item.ownerId?.name || 'Member'} size="sm" />
                        <span className="font-medium text-ink truncate">
                          {item.ownerId?.name || 'Member'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-muted shrink-0">
                        {item.ownerTrust?.averageRating != null ? (
                          <>
                            <Star
                              className="w-3.5 h-3.5 text-amber-500 fill-amber-500"
                              aria-hidden="true"
                            />
                            <span className="font-medium text-ink">
                              {item.ownerTrust.averageRating}
                            </span>
                          </>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-medium">
                            New
                          </span>
                        )}
                      </span>
                    </div>

                    {!isOwner && (
                      <Button
                        type="button"
                        variant={inKit ? 'secondary' : 'primary'}
                        size="sm"
                        loading={addingId === item._id}
                        disabled={inKit}
                        onClick={() => handleAddToKit(item._id)}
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
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
