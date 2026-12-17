import { useState } from 'react';

export default function ItemImage({ src, alt, className = 'w-full h-40 object-cover' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`bg-gray-100 border-b border-gray-200 flex items-center justify-center text-xs text-gray-400 ${className}`}
      >
        No photo
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
