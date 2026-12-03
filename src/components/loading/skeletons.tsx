/** Esqueletos: la forma del contenido con brillo, mientras llega del servidor */
export function Sk({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-lg ${className}`} />;
}

export function ProductCardSkeleton() {
  return (
    <div className="card flex flex-col overflow-hidden" aria-hidden>
      <div className="skeleton aspect-square" />
      <div className="space-y-2 p-4">
        <Sk className="h-3 w-2/5" />
        <Sk className="h-4 w-4/5" />
        <Sk className="mt-3 h-5 w-2/5" />
        <Sk className="mt-2 h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, withHeader = true }: { count?: number; withHeader?: boolean }) {
  return (
    <div role="status" aria-label="Cargando productos">
      {withHeader && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2"><Sk className="h-7 w-48" /><Sk className="h-3 w-24" /></div>
          <div className="flex gap-1"><Sk className="h-8 w-20 rounded-full" /><Sk className="h-8 w-28 rounded-full" /><Sk className="h-8 w-28 rounded-full" /></div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, i) => <ProductCardSkeleton key={i} />)}
      </div>
    </div>
  );
}

export function ProductPageSkeleton() {
  return (
    <div role="status" aria-label="Cargando producto">
      <Sk className="mb-4 h-4 w-64" />
      <div className="grid gap-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col-reverse gap-3 md:flex-row">
          <div className="flex gap-2 md:w-20 md:flex-col">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton h-16 w-16 shrink-0 rounded-xl md:h-20 md:w-20" />)}
          </div>
          <div className="skeleton aspect-square flex-1 rounded-2xl" />
        </div>
        <div className="space-y-3">
          <Sk className="h-4 w-28" />
          <Sk className="h-9 w-4/5" />
          <Sk className="h-8 w-40" />
          <div className="flex gap-2 pt-4">{[0, 1, 2, 3, 4].map((i) => <Sk key={i} className="h-10 w-12 rounded-xl" />)}</div>
          <Sk className="h-11 w-full max-w-sm rounded-xl" />
          <div className="space-y-2 pt-6"><Sk className="h-5 w-32" /><Sk className="h-3 w-full" /><Sk className="h-3 w-11/12" /><Sk className="h-3 w-3/5" /></div>
        </div>
      </div>
    </div>
  );
}
