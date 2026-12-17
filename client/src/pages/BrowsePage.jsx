import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES } from '../utils/constants.js';
import ItemImage from '../components/ItemImage.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge, { getAvailabilityTone } from '../components/ui/Badge.jsx';
import { CardGridSkeleton } from '../components/ui/Skeleton.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Browse Community Items</h1>
          <p className="text-sm text-gray-600 mt-0.5">
            {completedShares} successful {completedShares === 1 ? 'share' : 'shares'} in your community
          </p>
        </div>
        <Link
          to="/items/new"
          className="inline-flex items-center justify-center px-4 py-2 bg-teal-700 text-white rounded-lg text-sm font-medium hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          + Lend an Item
        </Link>
      </div>

      <div>
        <label htmlFor="browse-search" className="sr-only">
          Search items
        </label>
        <input
          id="browse-search"
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search items by name, description, or location..."
          className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {chipCategories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 ${
              category === cat
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
            }`}
          >
            {cat}
          </button>
        ))}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const isOwner = user && item.ownerId?._id === user._id;
            const inKit = cartItemIds.has(item._id);
            const availState = item.availability?.state || 'FREE';

            return (
              <Card key={item._id} className="overflow-hidden flex flex-col h-full">
                <Link to={`/items/${item._id}`} className="block">
                  <ItemImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-44 object-cover"
                  />
                </Link>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/items/${item._id}`}
                        className="font-semibold text-base text-gray-900 hover:text-teal-700 line-clamp-1"
                      >
                        {item.name}
                      </Link>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {item.location || 'Location not specified'}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-gray-600 truncate">
                        {item.ownerId?.name || 'Member'}{' '}
                        <span className="text-gray-500">
                          {item.ownerTrust?.averageRating != null
                            ? `★ ${item.ownerTrust.averageRating}`
                            : '(New)'}
                        </span>
                      </span>
                      <Badge tone={getAvailabilityTone(availState)}>
                        {item.availability?.label || 'Free today'}
                      </Badge>
                    </div>

                    {!isOwner && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={addingId === item._id}
                        disabled={inKit}
                        onClick={() => handleAddToKit(item._id)}
                        className="w-full"
                      >
                        {inKit ? 'In kit' : 'Add to kit'}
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
