import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapPin, Sparkles, Star } from 'lucide-react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES, CONDITIONS } from '../utils/constants.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import ItemImage from '../components/ItemImage.jsx';
import { ListSkeleton } from '../components/ui/Skeleton.jsx';

export default function ItemFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: '',
    category: CATEGORIES[0],
    condition: CONDITIONS[1],
    description: '',
    imageUrl: '',
    location: '',
    maxDays: 7,
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [aiFilling, setAiFilling] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    async function loadItem() {
      setLoading(true);
      try {
        const res = await api.get(`/items/${id}`);
        if (!active) return;
        const item = res.data.item;
        setForm({
          name: item.name || '',
          category: item.category || CATEGORIES[0],
          condition: item.condition || CONDITIONS[1],
          description: item.description || '',
          imageUrl: item.imageUrl || '',
          location: item.location || '',
          maxDays: item.maxDays ?? 7,
        });
      } catch (err) {
        if (active) {
          showToast(getErrorMessage(err));
          navigate('/dashboard');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadItem();
    return () => {
      active = false;
    };
  }, [id, isEdit, navigate, showToast]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleAiFill = async () => {
    if (!form.name.trim()) return;
    setAiFilling(true);
    try {
      const res = await api.post('/ai/listing', { name: form.name.trim() });
      const { category, description } = res.data;
      setForm((prev) => ({
        ...prev,
        category: category || prev.category,
        description: prev.description.trim() ? prev.description : description || '',
      }));
      showToast('Filled details with AI', 'success');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setAiFilling(false);
    }
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Item name is required';
    const maxD = form.maxDays === '' ? 7 : Number(form.maxDays);
    if (!Number.isInteger(maxD) || maxD < 1) {
      next.maxDays = 'Max borrow days must be a whole number of at least 1';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        maxDays: form.maxDays === '' ? 7 : Number(form.maxDays),
      };
      if (isEdit) {
        const res = await api.patch(`/items/${id}`, payload);
        showToast('Item updated', 'success');
        navigate(`/items/${res.data.item._id}`);
      } else {
        const res = await api.post('/items', payload);
        showToast('Item listed', 'success');
        navigate(`/items/${res.data.item._id}`);
      }
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto">
        <ListSkeleton count={2} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Edit Listing' : 'Lend an Item'}
        subtitle="Share an item with neighbours in your community. Only name, category, and condition are required."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <form onSubmit={handleSubmit} noValidate className="lg:col-span-2 space-y-5">
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-bold text-ink">1. Item Basics</h2>
            <Input
              id="item-name"
              label="Item Name"
              name="name"
              required
              value={form.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="e.g. Casio fx-991EX Calculator"
              rightSlot={
                !isEdit && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={aiFilling}
                    disabled={!form.name.trim()}
                    onClick={handleAiFill}
                    className="!min-h-[32px] !py-1 !px-3"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    <span>AI Assist: Fill</span>
                  </Button>
                )
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                id="item-category"
                label="Category"
                name="category"
                required
                value={form.category}
                onChange={handleChange}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>

              <Select
                id="item-condition"
                label="Condition"
                name="condition"
                required
                value={form.condition}
                onChange={handleChange}
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </Select>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-base font-bold text-ink">2. Borrowing &amp; Pickup</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="item-location"
                label="Pickup Location (optional)"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="e.g. Hostel 10, Room 214"
              />
              <Input
                id="item-maxdays"
                label="Max Borrow Days"
                type="number"
                name="maxDays"
                min={1}
                step={1}
                value={form.maxDays}
                error={errors.maxDays}
                onChange={handleChange}
              />
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-base font-bold text-ink">3. Photo &amp; Notes</h2>
            <Input
              id="item-image"
              label="Photo URL (optional)"
              type="url"
              name="imageUrl"
              value={form.imageUrl}
              onChange={handleChange}
              placeholder="https://images.unsplash.com/..."
            />
            <Textarea
              id="item-desc"
              label="Description (optional)"
              name="description"
              rows={3}
              value={form.description}
              onChange={handleChange}
              placeholder="Any notes about accessories, care, or pickup hours..."
            />
          </Card>

          <div className="flex items-center gap-3">
            <Button type="submit" loading={submitting}>
              {isEdit ? 'Save Changes' : 'Publish Listing'}
            </Button>
            <Link
              to={isEdit ? `/items/${id}` : '/browse'}
              className="px-5 py-2.5 min-h-[44px] inline-flex items-center rounded-full border border-border bg-surface text-sm font-medium text-ink hover:bg-stone-100"
            >
              Cancel
            </Link>
          </div>
        </form>

        <div className="lg:col-span-1 lg:sticky lg:top-24 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Live Card Preview
          </p>
          <Card className="overflow-hidden">
            <div className="relative aspect-[4/3] overflow-hidden">
              <ItemImage
                key={form.imageUrl}
                src={form.imageUrl}
                alt={form.name || 'Item preview'}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 right-3">
                <Badge tone="green">Free today</Badge>
              </div>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <h3 className="font-bold text-base text-ink truncate">
                  {form.name.trim() || 'Your Item Name'}
                </h3>
                <p className="inline-flex items-center gap-1.5 text-xs text-muted mt-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{form.location.trim() || 'Pickup location'}</span>
                </p>
              </div>
              <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Avatar name={user?.name || 'You'} size="sm" />
                  <span className="font-medium text-ink">{user?.name || 'You'}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-muted">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                  <span>Preview</span>
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
