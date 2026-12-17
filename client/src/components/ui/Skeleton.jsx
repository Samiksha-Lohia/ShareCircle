export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-surface rounded-2xl border border-border overflow-hidden animate-pulse"
        >
          <div className="aspect-[4/3] bg-stone-200" />
          <div className="p-4 space-y-3">
            <div className="h-4 bg-stone-200 rounded-full w-3/4" />
            <div className="h-3 bg-stone-200 rounded-full w-1/2" />
            <div className="h-10 bg-stone-100 rounded-full w-full mt-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ count = 3 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-surface rounded-2xl border border-border p-5 space-y-3 animate-pulse"
        >
          <div className="flex justify-between gap-4">
            <div className="h-4 bg-stone-200 rounded-full w-1/3" />
            <div className="h-6 bg-stone-200 rounded-full w-24" />
          </div>
          <div className="h-3 bg-stone-200 rounded-full w-2/3" />
          <div className="h-9 bg-stone-100 rounded-full w-32" />
        </div>
      ))}
    </div>
  );
}
