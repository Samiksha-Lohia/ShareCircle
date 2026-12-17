import { useState } from 'react';
import { Package } from 'lucide-react';

export default function ItemImage({ src, alt, className = 'w-full h-44 object-cover' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`bg-stone-100 flex flex-col items-center justify-center gap-1.5 text-stone-400 ${className}`}
      >
        <Package className="w-7 h-7" aria-hidden="true" />
        <span className="text-xs font-medium">No photo</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`bg-stone-100 ${className}`}
    />
  );
}
