import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../api/client.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';

export default function SignupPage() {
  const { user, loading, signup } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    communityCode: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <div className="p-8 text-sm text-gray-600">Loading...</div>;
  }

  if (user) {
    return <Navigate to="/browse" replace />;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Name is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address';
    }
    if (form.password.length < 6) {
      next.password = 'Password must be at least 6 characters';
    }
    if (!/^\d{10}$/.test(form.phone.trim())) {
      next.phone = 'Phone number must be exactly 10 digits';
    }
    if (!form.communityCode.trim()) {
      next.communityCode = 'Community code is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await signup(form);
      showToast('Account created', 'success');
      navigate('/browse');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500';

  return (
    <Card className="max-w-md mx-auto mt-8 p-6">
      <h1 className="text-xl font-bold text-gray-900 mb-1">Sign up for ShareCircle</h1>
      <p className="text-xs text-gray-500 mb-5">Join your college hostel or housing society.</p>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="signup-name" className="block text-sm font-medium text-gray-700 mb-1">
            Full Name
          </label>
          <input
            id="signup-name"
            type="text"
            name="name"
            required
            value={form.name}
            onChange={handleChange}
            className={inputClass}
            placeholder="Aarav Sharma"
          />
          {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="signup-email" className="block text-sm font-medium text-gray-700 mb-1">
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            name="email"
            required
            value={form.email}
            onChange={handleChange}
            className={inputClass}
            placeholder="aarav@college.edu"
          />
          {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
        </div>
        <div>
          <label htmlFor="signup-password" className="block text-sm font-medium text-gray-700 mb-1">
            Password (min 6 chars)
          </label>
          <input
            id="signup-password"
            type="password"
            name="password"
            required
            value={form.password}
            onChange={handleChange}
            className={inputClass}
            placeholder="******"
          />
          {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
        </div>
        <div>
          <label htmlFor="signup-phone" className="block text-sm font-medium text-gray-700 mb-1">
            Phone (10 digits)
          </label>
          <input
            id="signup-phone"
            type="tel"
            name="phone"
            required
            value={form.phone}
            onChange={handleChange}
            className={inputClass}
            placeholder="9876543210"
          />
          {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
        </div>
        <div>
          <label htmlFor="signup-community" className="block text-sm font-medium text-gray-700 mb-1">
            Community Code
          </label>
          <input
            id="signup-community"
            type="text"
            name="communityCode"
            required
            value={form.communityCode}
            onChange={handleChange}
            className={`${inputClass} uppercase`}
            placeholder="DEMO123"
          />
          {errors.communityCode && (
            <p className="text-xs text-red-600 mt-1">{errors.communityCode}</p>
          )}
        </div>
        <Button type="submit" loading={submitting} className="w-full">
          Sign up
        </Button>
      </form>
      <p className="mt-4 text-sm text-gray-600">
        Already have an account?{' '}
        <Link to="/login" className="text-teal-700 font-medium hover:underline">
          Login
        </Link>
      </p>
    </Card>
  );
}
