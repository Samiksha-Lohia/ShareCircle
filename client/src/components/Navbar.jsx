import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Compass,
  LayoutDashboard,
  LogOut,
  PackageOpen,
  Repeat,
  ShoppingBag,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../api/client.js';
import Avatar from './ui/Avatar.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cartCount } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setAvatarOpen(false);
      showToast('Logged out', 'success');
      navigate('/login');
    } catch (err) {
      showToast(getErrorMessage(err));
    } finally {
      setLoggingOut(false);
    }
  };

  const desktopLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
      isActive ? 'bg-primary text-white' : 'text-muted hover:bg-stone-100 hover:text-ink'
    }`;

  const mobileTabClass = ({ isActive }) =>
    `flex-1 flex flex-col items-center justify-center gap-0.5 py-2 min-h-[54px] text-[11px] font-medium transition-colors duration-150 ${
      isActive ? 'text-primary' : 'text-muted hover:text-ink'
    }`;

  return (
    <>
      <header className="bg-surface border-b border-border sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <Link
              to="/browse"
              className="inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
            >
              <span className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
                <Repeat className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-bold text-lg text-ink tracking-tight">ShareCircle</span>
            </Link>

            {user && (
              <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
                <NavLink to="/browse" className={desktopLinkClass}>
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>Browse</span>
                </NavLink>
                <NavLink to="/kit" className={desktopLinkClass}>
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>Kit</span>
                  {cartCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] leading-none rounded-full bg-accent text-white font-semibold">
                      {cartCount}
                    </span>
                  )}
                </NavLink>
                <NavLink to="/dashboard" className={desktopLinkClass}>
                  <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                  <span>Dashboard</span>
                </NavLink>
                <NavLink to="/profile" className={desktopLinkClass}>
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                  <span>Profile</span>
                </NavLink>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 border border-border text-xs font-medium text-ink">
                  <PackageOpen className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>{user.communityCode}</span>
                </span>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAvatarOpen((prev) => !prev)}
                    aria-expanded={avatarOpen}
                    aria-label="Account menu"
                    className="inline-flex items-center gap-2 p-1 pr-2 rounded-full border border-border hover:bg-stone-50 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[44px]"
                  >
                    <Avatar name={user.name} size="sm" />
                    <span className="hidden sm:inline text-xs font-medium text-ink max-w-[110px] truncate">
                      {user.name}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  </button>

                  {avatarOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-surface rounded-2xl border border-border p-1.5 z-50">
                      <Link
                        to="/profile"
                        onClick={() => setAvatarOpen(false)}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-ink hover:bg-stone-100"
                      >
                        <UserIcon className="w-4 h-4 text-muted" aria-hidden="true" />
                        <span>Profile &amp; Karma</span>
                      </Link>
                      <button
                        type="button"
                        disabled={loggingOut}
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-2 min-h-[44px] inline-flex items-center rounded-full text-sm font-medium text-ink hover:bg-stone-100"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="px-4 py-2 min-h-[44px] inline-flex items-center rounded-full bg-primary text-white text-sm font-medium hover:bg-primary-hover"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {user && (
        <nav
          aria-label="Mobile bottom navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border flex items-center"
        >
          <NavLink to="/browse" className={mobileTabClass}>
            <Compass className="w-5 h-5" aria-hidden="true" />
            <span>Browse</span>
          </NavLink>
          <NavLink to="/kit" className={mobileTabClass}>
            <div className="relative">
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.5 text-[10px] leading-none rounded-full bg-accent text-white font-semibold">
                  {cartCount}
                </span>
              )}
            </div>
            <span>Kit</span>
          </NavLink>
          <NavLink to="/dashboard" className={mobileTabClass}>
            <LayoutDashboard className="w-5 h-5" aria-hidden="true" />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/profile" className={mobileTabClass}>
            <UserIcon className="w-5 h-5" aria-hidden="true" />
            <span>Profile</span>
          </NavLink>
        </nav>
      )}
    </>
  );
}
