import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-primary text-white hover:bg-primary-hover border border-primary',
  secondary: 'bg-surface text-ink border border-border hover:bg-stone-100',
  accent: 'bg-accent text-white hover:bg-accent-hover border border-accent',
  danger: 'bg-red-600 text-white hover:bg-red-700 border border-red-600',
  dangerOutline: 'bg-surface text-red-700 border border-red-300 hover:bg-red-50',
  ghost: 'bg-transparent text-muted hover:bg-stone-100 border border-transparent',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}) {
  const sizeClass =
    size === 'sm'
      ? 'px-4 py-2 text-xs min-h-[38px]'
      : 'px-5 py-2.5 text-sm min-h-[44px]';

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${VARIANTS[variant] || VARIANTS.primary} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}
