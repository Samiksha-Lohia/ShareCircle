export default function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`bg-surface rounded-2xl border border-border ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
