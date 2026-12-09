import { CategoryIcon } from "@/components/icons";
import Link from "next/link";
import { CategorySidebar } from "@/components/category-sidebar";
import { ProductCard } from "@/components/product-card";
import { BrandImage } from "@/components/logo";
import { getBrandState } from "@/lib/brand";
import { getCategoriesWithCount, getNovedades, searchProducts } from "@/lib/queries";
import { NovedadesCarousel } from "@/components/novedades-carousel";
import { getCardSlideMs } from "@/lib/store-settings";
import { Suspense } from "react";
import { ProductGridSkeleton } from "@/components/loading/skeletons";

export const dynamic = "force-dynamic";

type SP = { q?: string; categoria?: string; orden?: string };

export default async function Home({ searchParams }: { searchParams: SP }) {
  const hero = (await getBrandState()).appearance;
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
        <section className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-r from-doshi-700 via-doshi-600 to-doshi-500 p-6 text-white shadow-lg md:p-10">
          <div className="flex items-center justify-between gap-6">
            <div>
              {hero.texts.heroKicker && <p className="text-sm font-bold uppercase tracking-widest text-doshi-200">{hero.texts.heroKicker}</p>}
              {hero.texts.heroTitle && <h1 className="mt-1 text-3xl font-black md:text-5xl">{hero.texts.heroTitle}</h1>}
              {hero.texts.heroText && <p className="mt-3 max-w-lg whitespace-pre-line text-doshi-100">{hero.texts.heroText}</p>}
            </div>
            <div className={`shrink-0 ${hero.places.hero.mobile ? "" : "hidden md:block"}`}><BrandImage place="hero" compact={hero.places.hero.mobile ? 28 : false} className="drop-shadow-xl" /></div>
          </div>
        </section>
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
  const [items, slideMs] = await Promise.all([searchProducts({ q, category: categoria, sort: orden }), getCardSlideMs()]);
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
              {[["", "Nuevos"], ["precio-asc", "Menor precio"], ["precio-desc", "Mayor precio"]].map(([v, l]) => (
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
