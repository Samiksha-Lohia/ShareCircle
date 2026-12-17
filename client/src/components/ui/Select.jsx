export default function Select({
  id,
  label,
  required = false,
  error = '',
  className = '',
  children,
  ...props
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label} {required && <span className="text-red-600">*</span>}
        </label>
      )}
      <select
        id={id}
        required={required}
        className={`w-full px-3.5 py-2.5 min-h-[44px] bg-surface border rounded-xl text-sm text-ink transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          error ? 'border-red-400 focus-visible:ring-red-500' : 'border-border'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
