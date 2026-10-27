import Link from "next/link";
import type { Category } from "@/db";

export function CategorySidebar({ categories, active, q }: { categories: (Category & { count: number })[]; active?: string; q?: string }) {
  const href = (slug?: string) => {
    const sp = new URLSearchParams();
    if (slug) sp.set("categoria", slug);
    if (q) sp.set("q", q);
    return `/${sp.toString() ? `?${sp}` : ""}`;
  };
  const item = (isActive: boolean) =>
    `flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition whitespace-nowrap ${isActive ? "bg-doshi-600 text-white shadow" : "text-gray-700 hover:bg-doshi-100"}`;

  return (
    <aside className="md:w-60 md:shrink-0">
      <div className="md:sticky md:top-24">
        <h2 className="mb-2 hidden px-3 text-xs font-black uppercase tracking-wider text-doshi-700 md:block">Categorías</h2>
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-col md:gap-1 md:overflow-visible md:px-0">
          <Link href={href()} className={item(!active)}><span>🛍️ Todo</span></Link>
          {categories.map((c) => (
            <Link key={c.id} href={href(c.slug)} className={item(active === c.slug)}>
              <span>{c.emoji} {c.name}</span>
              <span className={`hidden text-xs md:inline ${active === c.slug ? "text-doshi-100" : "text-gray-400"}`}>{c.count}</span>
            </Link>
          ))}
        </nav>
      </div>
    </aside>
  );
}
