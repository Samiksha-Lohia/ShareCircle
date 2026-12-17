export default function Avatar({ name = 'Member', size = 'md', className = '' }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'M';

  const sizeClass =
    size === 'lg'
      ? 'w-14 h-14 text-lg'
      : size === 'sm'
        ? 'w-7 h-7 text-xs'
        : 'w-9 h-9 text-xs';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full bg-primary-soft text-primary font-semibold shrink-0 ${sizeClass} ${className}`}
    >
      {initials}
    </span>
  );
}
