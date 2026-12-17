import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Award, Lock, Repeat, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../api/client.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <div className="p-8 text-sm text-muted">Loading...</div>;
  }

  if (user) {
    return <Navigate to="/browse" replace />;
  }

  const validate = () => {
    const next = {};
    if (!email.trim()) next.email = 'Email is required';
    if (!password) next.password = 'Password is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await login({ email, password });
      showToast('Logged in successfully', 'success');
      navigate('/browse');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-4 lg:py-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
      <div className="space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-soft text-primary text-xs font-semibold">
          <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Friendly Neighbourhood Library</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight leading-tight">
          Borrow what you need for a few days. Share what sits idle.
        </h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed">
          ShareCircle connects people in the same college hostel or housing society so you never
          have to buy a calculator, toolset, or racket for one weekend.
        </p>

        <div className="space-y-3 pt-2">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-full bg-surface border border-border text-primary flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Private to your community</h2>
              <p className="text-xs text-muted">
                Every listing is scoped to your shared community code—like <code className="font-mono text-ink">DEMO123</code>.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-full bg-surface border border-border text-primary flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Contact shared only after approval</h2>
              <p className="text-xs text-muted">
                Phone and email stay hidden until the owner approves your borrow request.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-full bg-surface border border-border text-primary flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Karma &amp; trust built in</h2>
              <p className="text-xs text-muted">
                Earn karma for lending and returning on time, backed by community reviews.
              </p>
            </div>
          </div>
        </div>
      </div>

      <Card className="p-6 sm:p-8 w-full max-w-md mx-auto lg:max-w-none">
        <h2 className="text-2xl font-bold text-ink mb-1">Welcome back</h2>
        <p className="text-xs text-muted mb-6">Log in to access your community shelf.</p>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            id="login-email"
            label="Email"
            type="email"
            required
            value={email}
            error={errors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((prev) => ({ ...prev, email: '' }));
            }}
            placeholder="aman@demo.com"
          />
          <Input
            id="login-password"
            label="Password"
            type="password"
            required
            value={password}
            error={errors.password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((prev) => ({ ...prev, password: '' }));
            }}
            placeholder="******"
          />
          <Button type="submit" loading={submitting} className="w-full">
            Login
          </Button>
        </form>
        <p className="mt-5 text-sm text-muted text-center">
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="text-primary font-semibold hover:underline">
            Sign up
          </Link>
        </p>
      </Card>
    </div>
  );
}
