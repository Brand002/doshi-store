"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BoxIcon, ClipboardIcon, HomeIcon, TagIcon, UsersIcon, PlusIcon } from "@/components/icons";

type Cat = { id: string; name: string; emoji: string | null; count: number };

export function AdminNav({ toPrepare, categories }: { toPrepare: number; categories: Cat[] }) {
  const path = usePathname();
  const sp = useSearchParams();
  const activeCat = sp.get("categoria");
  const link = (href: string, exact = false) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition ${(exact ? path === href : path.startsWith(href)) ? "bg-doshi-600 text-white" : "text-doshi-100 hover:bg-doshi-900"}`;

  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:overflow-visible">
      <Link href="/admin" className={link("/admin", true)}><HomeIcon /> Resumen</Link>
      <Link href="/admin/pedidos" className={link("/admin/pedidos")}>
        <ClipboardIcon /> Pedidos
        {toPrepare > 0 && <span className="ml-auto rounded-full bg-pink-500 px-2 text-xs font-black text-white">{toPrepare}</span>}
      </Link>
      <Link href="/admin/productos" className={link("/admin/productos")}><BoxIcon /> Productos</Link>

      <div className="hidden md:block">
        <div className="mt-4 flex items-center justify-between px-3 pb-1">
          <span className="text-xs font-black uppercase tracking-wider text-doshi-400">Categorías</span>
          <Link href="/admin/categorias" title="Crear / editar categorías" className="rounded p-1 text-doshi-300 hover:bg-doshi-900 hover:text-white"><PlusIcon className="h-4 w-4" /></Link>
        </div>
        {categories.map((c) => (
          <Link key={c.id} href={`/admin/productos?categoria=${c.id}`}
            className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-sm ${activeCat === c.id ? "bg-doshi-800 text-white" : "text-doshi-200 hover:bg-doshi-900"}`}>
            <span className="truncate">{c.emoji} {c.name}</span><span className="text-xs text-doshi-400">{c.count}</span>
          </Link>
        ))}
        <Link href="/admin/categorias" className={`${link("/admin/categorias")} mt-1`}><TagIcon /> Gestionar categorías</Link>
      </div>
      <Link href="/admin/categorias" className={`${link("/admin/categorias")} md:hidden`}><TagIcon /> Categorías</Link>
      <Link href="/admin/clientes" className={`${link("/admin/clientes")} md:mt-4`}><UsersIcon /> Clientes</Link>
    </nav>
  );
}
