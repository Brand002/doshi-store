import Link from "next/link";
import { Suspense } from "react";
import { count, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getCategoriesWithCount } from "@/lib/queries";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "@/components/logo";
import { AdminNav } from "./admin-nav";

export const dynamic = "force-dynamic";
export const metadata = { title: "Administrador" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [[{ toPrepare }], cats] = await Promise.all([
    db.select({ toPrepare: count() }).from(orders).where(eq(orders.status, "PAID")),
    getCategoriesWithCount(false),
  ]);

  return (
    <div className="min-h-screen bg-gray-50 md:flex">
      <aside className="border-b border-doshi-900 bg-doshi-950 text-doshi-100 md:fixed md:inset-y-0 md:w-64 md:overflow-y-auto md:border-b-0">
        <div className="flex items-center justify-between p-4 md:block">
          <Link href="/admin" className="block rounded-xl bg-white px-3 py-2"><Logo /></Link>
          <p className="hidden px-1 pt-3 text-xs text-doshi-300 md:block">Sesión: {admin.name}</p>
        </div>
        <Suspense><AdminNav toPrepare={toPrepare} categories={cats.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, count: c.count }))} /></Suspense>
        <div className="hidden space-y-1 p-3 md:block">
          <Link href="/" className="block rounded-lg px-3 py-2 text-sm text-doshi-200 hover:bg-doshi-900">↗ Ver tienda</Link>
          <form action={logoutAction}><button className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-300 hover:bg-doshi-900">Cerrar sesión</button></form>
        </div>
      </aside>
      <main className="flex-1 p-4 md:ml-64 md:p-8">{children}</main>
    </div>
  );
}
