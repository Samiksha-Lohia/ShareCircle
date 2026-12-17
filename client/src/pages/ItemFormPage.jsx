import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES, CONDITIONS } from '../utils/constants.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import ItemImage from '../components/ItemImage.jsx';
import { ListSkeleton } from '../components/ui/Skeleton.jsx';

export default function ItemFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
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
      <div className="max-w-lg mx-auto">
        <ListSkeleton count={2} />
      </div>
    );
  }

  const inputClass =
    'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500';

  return (
    <Card className="max-w-lg mx-auto p-6">
      <h1 className="text-xl font-bold text-gray-900 mb-4">
        {isEdit ? 'Edit Item' : 'Add an Item to Lend'}
      </h1>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="item-name" className="block text-sm font-medium text-gray-700 mb-1">
            Item Name <span className="text-red-600">*</span>
          </label>
          <div className="flex gap-2">
            <input
              id="item-name"
              type="text"
              name="name"
              required
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Casio fx-991EX Calculator"
              className={`${inputClass} flex-1`}
            />
            {!isEdit && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={aiFilling}
                disabled={!form.name.trim()}
                onClick={handleAiFill}
                className="shrink-0"
              >
                Fill with AI
              </Button>
            )}
          </div>
          {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="item-category" className="block text-sm font-medium text-gray-700 mb-1">
            Category <span className="text-red-600">*</span>
          </label>
          <select
            id="item-category"
            name="category"
            required
            value={form.category}
            onChange={handleChange}
            className={`${inputClass} bg-white`}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="item-condition" className="block text-sm font-medium text-gray-700 mb-1">
            Condition <span className="text-red-600">*</span>
          </label>
          <select
            id="item-condition"
            name="condition"
            required
            value={form.condition}
            onChange={handleChange}
            className={`${inputClass} bg-white`}
          >
            {CONDITIONS.map((cond) => (
              <option key={cond} value={cond}>
                {cond}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="item-location" className="block text-sm font-medium text-gray-700 mb-1">
            Pickup Location (optional)
          </label>
          <input
            id="item-location"
            type="text"
            name="location"
            value={form.location}
            onChange={handleChange}
            placeholder="e.g. Hostel 10, Room 214"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="item-maxdays" className="block text-sm font-medium text-gray-700 mb-1">
            Max Borrow Days (optional)
          </label>
          <input
            id="item-maxdays"
            type="number"
            name="maxDays"
            min={1}
            step={1}
            value={form.maxDays}
            onChange={handleChange}
            className={inputClass}
          />
          {errors.maxDays && <p className="text-xs text-red-600 mt-1">{errors.maxDays}</p>}
        </div>

        <div>
          <label htmlFor="item-image" className="block text-sm font-medium text-gray-700 mb-1">
            Photo URL (optional)
          </label>
          <input
            id="item-image"
            type="url"
            name="imageUrl"
            value={form.imageUrl}
            onChange={handleChange}
            placeholder="https://..."
            className={inputClass}
          />
          {form.imageUrl.trim() && (
            <div className="mt-2 rounded-lg overflow-hidden border border-gray-200">
              <ItemImage
                key={form.imageUrl}
                src={form.imageUrl}
                alt="Preview"
                className="w-full h-40 object-cover"
              />
            </div>
          )}
        </div>

        <div>
          <label htmlFor="item-desc" className="block text-sm font-medium text-gray-700 mb-1">
            Description (optional)
          </label>
          <textarea
            id="item-desc"
            name="description"
            rows={3}
            value={form.description}
            onChange={handleChange}
            placeholder="Any notes about the item..."
            className={inputClass}
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" loading={submitting}>
            {isEdit ? 'Save Changes' : 'Add Item'}
          </Button>
          <Link
            to={isEdit ? `/items/${id}` : '/browse'}
            className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </Card>
  );
}
