export default function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`bg-white rounded-xl border border-gray-200 shadow-xs ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
