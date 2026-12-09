import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { RegisterAdminSW } from "@/components/admin-app";
import { Suspense } from "react";
import { count, eq } from "drizzle-orm";
import { db, orders, chatConversations } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getCategoriesWithCount } from "@/lib/queries";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "@/components/logo";
import { getBrandState } from "@/lib/brand";
import { Drawer } from "@/components/drawer";
import { AdminNav } from "./admin-nav";
import { ThemeSelector } from "@/components/theme-selector";
import { ExternalIcon, LogoutIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Administrador",
  manifest: "/doshi-admin.webmanifest",
  appleWebApp: { capable: true, title: "Doshi Admin", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#240a4d" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  // Rastreo de Envíoclick en segundo plano (como mucho cada 20 min; no frena la página)
  void import("@/lib/envioclick").then((m) => m.refreshStaleTracking()).catch(() => {});
  const [[{ toPrepare }], [{ toReview }], cats, [{ waitingChats }]] = await Promise.all([
    db.select({ toPrepare: count() }).from(orders).where(eq(orders.status, "PAID")),
    db.select({ toReview: count() }).from(orders).where(eq(orders.status, "PAYMENT_REVIEW")),
    getCategoriesWithCount(false),
    db.select({ waitingChats: count() }).from(chatConversations).where(eq(chatConversations.status, "waiting")).catch(() => [{ waitingChats: 0 }]),
  ]);
  // Logo del panel: con recuadro blanco, o directo sobre el fondo morado (ahí se usa la versión para fondo oscuro)
  const adminBox = (await getBrandState()).appearance.places.admin.box !== false;
  const adminLogo = (pad: string) => adminBox
    ? <span className={`block overflow-hidden rounded-xl bg-white ${pad}`}><Logo place="admin" /></span>
    : <span className="block overflow-hidden py-1"><Logo place="admin" forceTheme="dark" /></span>;
  const navCats = cats.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, count: c.count }));

  const footer = (
    <div className="mt-4 space-y-1 border-t border-doshi-900 pt-3">
      <p className="px-3 pb-1 text-xs text-doshi-300">Sesión: {admin.name}</p>
      <div className="px-2 pb-2">
        <p className="px-1 pb-1 text-[11px] font-black uppercase tracking-wider text-doshi-400">Apariencia</p>
        <ThemeSelector initial={admin.theme} compact />
      </div>
      <Link href="/" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-doshi-100 hover:bg-doshi-900"><ExternalIcon /> Ver tienda</Link>
      <form action={logoutAction}>
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-300 hover:bg-doshi-900"><LogoutIcon /> Cerrar sesión</button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 md:flex print:block print:min-h-0 print:bg-white">
      <RegisterAdminSW />
      {/* Barra superior en celular: menú de 3 rayas + logo + cerrar sesión */}
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-doshi-950 px-3 py-2 md:hidden print:hidden">
        <Suspense>
          <Drawer dark title={adminLogo("px-3 py-1.5")}>
            <AdminNav toPrepare={toPrepare} toReview={toReview} categories={navCats} waitingChats={waitingChats} />
            {footer}
          </Drawer>
        </Suspense>
        <Link href="/admin" className="min-w-0">{adminLogo("px-2 py-1")}</Link>
        {waitingChats > 0 && <Link href="/admin/chats" className="ml-auto rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-white">💬 {waitingChats}</Link>}
        {toReview > 0 && <Link href="/admin/pedidos?estado=PAYMENT_REVIEW" className="ml-auto rounded-full bg-sky-500 px-2.5 py-0.5 text-xs font-black text-white">🧾 {toReview}</Link>}
        {toPrepare > 0 && <Link href="/admin/pedidos?estado=PAID" className="ml-auto rounded-full bg-pink-500 px-2.5 py-0.5 text-xs font-black text-white">{toPrepare} por alistar</Link>}
      </header>

      {/* Menú lateral fijo en computador */}
      <aside className="hidden bg-doshi-950 text-doshi-100 md:fixed md:inset-y-0 md:block md:w-64 md:overflow-y-auto print:!hidden">
        <div className="p-4">
          <Link href="/admin" className="block">{adminLogo("px-3 py-2")}</Link>
        </div>
        <div className="px-3 pb-4">
          <Suspense><AdminNav toPrepare={toPrepare} toReview={toReview} categories={navCats} waitingChats={waitingChats} /></Suspense>
          {footer}
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:ml-64 md:p-8 print:m-0 print:p-0">{children}</main>
    </div>
  );
}
