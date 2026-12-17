import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Info, Repeat, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../api/client.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';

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
    return <div className="p-8 text-sm text-muted">Loading...</div>;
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

  return (
    <div className="max-w-5xl mx-auto py-4 lg:py-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
      <div className="space-y-6 lg:pt-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-soft text-primary text-xs font-semibold">
          <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Join Your Community</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight leading-tight">
          Start lending and borrowing with neighbours in under a minute.
        </h1>

        <Card className="p-5 space-y-2.5 bg-primary-soft/30 border-teal-200">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Info className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>What is a Community Code?</span>
          </div>
          <p className="text-xs text-ink leading-relaxed">
            A community code is a shared group ID for your hostel, wing, or housing society (for
            example, <code className="font-mono font-semibold">DEMO123</code> or{' '}
            <code className="font-mono font-semibold">IITB-H10</code>). Only members with the
            same code can see each other&apos;s items and send borrow requests.
          </p>
        </Card>

        <div className="space-y-3">
          <div className="flex items-center gap-2.5 text-sm text-muted">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>No spam—phone &amp; email are only revealed after approval.</span>
          </div>
          <div className="flex items-center gap-2.5 text-sm text-muted">
            <Sparkles className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <span>Bundle kits with AI or join queues when popular items are out.</span>
          </div>
        </div>
      </div>

      <Card className="p-6 sm:p-8 w-full max-w-md mx-auto lg:max-w-none">
        <h2 className="text-2xl font-bold text-ink mb-1">Create your account</h2>
        <p className="text-xs text-muted mb-6">All fields are required to join your community.</p>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            id="signup-name"
            label="Full Name"
            name="name"
            required
            value={form.name}
            error={errors.name}
            onChange={handleChange}
            placeholder="Aarav Sharma"
          />
          <Input
            id="signup-email"
            label="Email"
            type="email"
            name="email"
            required
            value={form.email}
            error={errors.email}
            onChange={handleChange}
            placeholder="aarav@college.edu"
          />
          <Input
            id="signup-password"
            label="Password (min 6 chars)"
            type="password"
            name="password"
            required
            value={form.password}
            error={errors.password}
            onChange={handleChange}
            placeholder="******"
          />
          <Input
            id="signup-phone"
            label="Phone (10 digits)"
            type="tel"
            name="phone"
            required
            value={form.phone}
            error={errors.phone}
            onChange={handleChange}
            placeholder="9876543210"
          />
          <Input
            id="signup-community"
            label="Community Code"
            type="text"
            name="communityCode"
            required
            value={form.communityCode}
            error={errors.communityCode}
            helper="Ask your hostel or society admin, or try DEMO123."
            onChange={handleChange}
            className="uppercase"
            placeholder="DEMO123"
          />
          <Button type="submit" loading={submitting} className="w-full">
            Sign up
          </Button>
        </form>
        <p className="mt-5 text-sm text-muted text-center">
          Already have an account?{' '}
          <Link to="/login" className="text-primary font-semibold hover:underline">
            Login
          </Link>
        </p>
      </Card>
    </div>
  );
}
