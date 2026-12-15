import { CategoryIcon } from "@/components/category-icon";
import Link from "next/link";
import { CategorySidebar } from "@/components/category-sidebar";
import { ProductCard } from "@/components/product-card";
import { BrandImage } from "@/components/logo";
import { HeroBanner } from "@/components/hero-banner";
import { getCategoriesWithCount, getNovedades, searchProducts } from "@/lib/queries";
import { NovedadesCarousel } from "@/components/novedades-carousel";
import { getCardSlideMs } from "@/lib/store-settings";
import { Suspense } from "react";
import { ProductGridSkeleton } from "@/components/loading/skeletons";

export const dynamic = "force-dynamic";

type SP = { q?: string; categoria?: string; orden?: string };

export default async function Home({ searchParams }: { searchParams: SP }) {
  const q = searchParams.q?.trim() || undefined;
  const showHome = !q && !searchParams.categoria;
  const [cats, novedades] = await Promise.all([
    getCategoriesWithCount(),
    showHome ? getNovedades() : Promise.resolve([]),
  ]);
  const current = cats.find((c) => c.slug === searchParams.categoria);
  const title = q ? `Resultados para “${q}”` : current ? current.name : "Todos los productos";

  return (
    <>
      {!q && !current && (
        <HeroBanner />
      )}

      {showHome && <NovedadesCarousel items={novedades} />}

      <div className="flex flex-col gap-6 md:flex-row">
        <CategorySidebar categories={cats} active={searchParams.categoria} q={q} />
        <section className="flex-1">
          <Suspense key={`${q ?? ""}|${searchParams.categoria ?? ""}|${searchParams.orden ?? ""}`} fallback={<ProductGridSkeleton />}>
            <ProductResults q={q} categoria={searchParams.categoria} orden={searchParams.orden} title={title} current={current ? { name: current.name } : null} />
          </Suspense>
        </section>
      </div>
    </>
  );
}

/** Lista de productos (se muestra con esqueleto mientras llega) */
async function ProductResults({ q, categoria, orden, title, current }: { q?: string; categoria?: string; orden?: string; title: string; current: { name: string } | null }) {
  const [found, slideMs] = await Promise.all([searchProducts({ q, category: categoria, sort: orden === "variado" || !orden ? undefined : orden }), getCardSlideMs()]);
  // Vista por defecto ("Variado"): se intercalan las categorías para que no salgan todos los de una juntos
  const mixed = !orden || orden === "variado";
  const items = mixed && !categoria ? mixCategories(found) : found;
  const searchParams = { orden };
  const sortHref = (o: string) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (categoria) sp.set("categoria", categoria);
    if (o) sp.set("orden", o);
    return `/?${sp}`;
  };
  return (
    <div className="fade-up">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-black text-doshi-950">{current && !q && <CategoryIcon name={current.name} className="h-6 w-6 text-doshi-600" />}{title}</h2>
              <p className="text-sm text-gray-500">{items.length} producto{items.length !== 1 && "s"}</p>
            </div>
            <div className="flex gap-1 text-sm">
              {(categoria ? [["", "Nuevos"], ["precio-asc", "Menor precio"], ["precio-desc", "Mayor precio"]] : [["", "Variado"], ["nuevos", "Nuevos"], ["precio-asc", "Menor precio"], ["precio-desc", "Mayor precio"]]).map(([v, l]) => (
                <Link key={v} href={sortHref(v)} className={`rounded-full px-3 py-1.5 font-semibold ${(searchParams.orden ?? "") === v ? "bg-doshi-900 text-white" : "bg-white text-gray-600 hover:bg-doshi-100"}`}>{l}</Link>
              ))}
            </div>
          </div>

          {items.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 p-12 text-center">
              <BrandImage place="pages" className="opacity-60" />
              <p className="font-bold">No encontramos productos.</p>
              <Link href="/" className="btn-secondary">Ver todo el catálogo</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((p) => <ProductCard key={p.id} p={p} slideMs={slideMs} />)}
            </div>
          )}
    </div>
  );
}

/**
 * Reparte los productos para que las categorías se vean mezcladas y parejas en toda la lista:
 * arriba sale uno de cada categoría, empezando por las que tienen MENOS productos (para que se vean),
 * y luego cada categoría se esparce de forma proporcional (las grandes salen más seguido, pero no
 * todas al final). Dentro de cada una, del más nuevo al más viejo. Siempre da el mismo orden.
 */
function mixCategories<T extends { category?: string | null }>(list: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const p of list) {
    const k = p.category ?? "";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(p); // la lista ya viene del más nuevo al más viejo
  }
  // Categorías de menos a más productos (empate: la que tiene el producto más nuevo primero)
  const order = [...groups.keys()].sort((a, b) => groups.get(a)!.length - groups.get(b)!.length);
  // Posición ideal: el i-ésimo de una categoría con n productos va en i / n (todas arrancan arriba)
  const slots = [...groups.entries()].flatMap(([k, items]) =>
    items.map((p, i) => ({ p, k, pos: i / items.length, rank: order.indexOf(k) })));
  slots.sort((a, b) => a.pos - b.pos || a.rank - b.rank);
  // Ajuste final: si quedan dos seguidos de la misma categoría, se cambia con el siguiente distinto
  for (let i = 1; i < slots.length; i++) {
    if (slots[i].k !== slots[i - 1].k) continue;
    const j = slots.findIndex((x, n) => n > i && x.k !== slots[i - 1].k);
    if (j > 0) { const [x] = slots.splice(j, 1); slots.splice(i, 0, x); }
  }
  return slots.map((x) => x.p);
}
