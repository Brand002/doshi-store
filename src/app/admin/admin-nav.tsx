"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BoxIcon, CardIcon, ChartIcon, MegaphoneIcon, ChatIcon, ClipboardIcon, HomeIcon, TagIcon, UsersIcon, PlusIcon, TruckIcon } from "@/components/icons";
import { CategoryIcon } from "@/components/category-icon";

type Cat = { id: string; name: string; emoji: string | null; count: number };

/** Chats que necesitan atención (esperando o con mensajes sin leer). Se actualiza cada 15 s y al abrir un chat. */
export function useWaitingChats(initial: number) {
  const [n, setN] = useState(initial);
  useEffect(() => {
    let alive = true;
    const tick = () => fetch("/api/admin/chats?filtro=contador", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((d) => {
      if (!alive || !d) return;
      setN(d.attention ?? d.waiting);
      // Número en el ícono de la app instalada (barra de tareas / celular)
      const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
      const total = d.badge?.total ?? 0;
      if (nav.setAppBadge) (total > 0 ? nav.setAppBadge(total) : nav.clearAppBadge!()).catch(() => {});
    }).catch(() => {});
    tick();
    const t = setInterval(tick, 15000);
    const onVis = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("doshi:chats-seen", tick);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("doshi:chats-seen", tick); };
  }, []);
  return n;
}

export function AdminNav({ toPrepare, toReview = 0, categories, waitingChats = 0 }: { toPrepare: number; toReview?: number; categories: Cat[]; waitingChats?: number }) {
  const waiting = useWaitingChats(waitingChats);
  const path = usePathname();
  const sp = useSearchParams();
  const activeCat = sp.get("categoria");
  const link = (href: string, exact = false) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition ${(exact ? path === href : path.startsWith(href)) && !(href === "/admin/productos" && activeCat) ? "bg-doshi-600 text-white" : "text-doshi-100 hover:bg-doshi-900"}`;

  return (
    <nav className="space-y-1">
      <Link href="/admin" className={link("/admin", true)}><HomeIcon /> Resumen</Link>
      <Link href="/admin/pedidos" className={link("/admin/pedidos")}>
        <ClipboardIcon /> Pedidos
        {toReview > 0 && <span className="ml-auto rounded-full bg-sky-500 px-2 text-xs font-black text-white" title="Comprobantes por verificar">🧾 {toReview}</span>}
        {toPrepare > 0 && <span className={`${toReview > 0 ? "" : "ml-auto "}rounded-full bg-pink-500 px-2 text-xs font-black text-white`} title="Pagados por alistar">{toPrepare}</span>}
      </Link>
      <Link href="/admin/chats" className={link("/admin/chats")}>
        <ChatIcon /> Chats con clientes
        {waiting > 0 && <span className="ml-auto animate-pulse rounded-full bg-emerald-500 px-2 text-xs font-black text-white">{waiting}</span>}
      </Link>
      <Link href="/admin/comunidad" className={link("/admin/comunidad")}><ChatIcon /> Chat comunidad</Link>
      <Link href="/admin/envios" className={link("/admin/envios")}><TruckIcon /> Envíos (Envíoclick)</Link>
      <Link href="/admin/guias" className={link("/admin/guias")}><ClipboardIcon /> Guías manuales</Link>
      <Link href="/admin/agente" className={link("/admin/agente")}><MegaphoneIcon /> Agente publicitario</Link>
      <Link href="/admin/finanzas" className={link("/admin/finanzas")}><ChartIcon /> Finanzas</Link>
      <Link href="/admin/pagos" className={link("/admin/pagos")}><CardIcon /> Pagos</Link>
      <Link href="/admin/apariencia" className={link("/admin/apariencia")}><TagIcon /> Apariencia de la tienda</Link>
      <Link href="/admin/productos" className={link("/admin/productos")}><BoxIcon /> Productos</Link>

      <div className="mt-4 flex items-center justify-between px-3 pb-1 pt-2">
        <span className="text-xs font-black uppercase tracking-wider text-doshi-400">Categorías</span>
        <Link href="/admin/categorias" title="Crear / editar categorías" className="rounded p-1 text-doshi-300 hover:bg-doshi-900 hover:text-white"><PlusIcon className="h-4 w-4" /></Link>
      </div>
      {categories.map((c) => (
        <Link key={c.id} href={`/admin/productos?categoria=${c.id}`}
          className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-sm ${activeCat === c.id ? "bg-doshi-800 text-white" : "text-doshi-200 hover:bg-doshi-900"}`}>
          <span className="flex min-w-0 items-center gap-2.5"><CategoryIcon name={c.name} className="h-4 w-4 shrink-0" /><span className="truncate">{c.name}</span></span><span className="text-xs text-doshi-400">{c.count}</span>
        </Link>
      ))}
      <Link href="/admin/categorias" className={link("/admin/categorias")}><TagIcon /> Gestionar categorías</Link>
      <div className="pt-3"><Link href="/admin/clientes" className={link("/admin/clientes")}><UsersIcon /> Clientes</Link></div>
    </nav>
  );
}

/** Burbuja 💬 de la barra superior en el celular (misma cuenta que el menú, se actualiza sola) */
export function ChatsBubble({ initial }: { initial: number }) {
  const n = useWaitingChats(initial);
  if (n <= 0) return null;
  return <Link href="/admin/chats" className="ml-auto rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-white">💬 {n}</Link>;
}
