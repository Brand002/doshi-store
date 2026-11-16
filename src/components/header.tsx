import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getCategoriesWithCount } from "@/lib/queries";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "./logo";
import { CartButton } from "./cart-button";
import { SearchBar } from "./search-bar";
import { Drawer } from "./drawer";
import { UserIcon , BagIcon, CategoryIcon } from "./icons";

export async function Header() {
  const [s, cats] = await Promise.all([getSession(), getCategoriesWithCount()]);
  const drawerLink = "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-doshi-100";

  return (
    <header className="sticky top-0 z-30 border-b border-doshi-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3 md:flex-nowrap md:gap-6">
        {/* Menú hamburguesa (solo celular) */}
        <div className="md:hidden">
          <Drawer title={<Logo />}>
            <p className="px-3 pb-1 pt-2 text-xs font-black uppercase tracking-wider text-doshi-700">Categorías</p>
            <nav className="space-y-0.5">
              <Link href="/" className={drawerLink}><span className="flex items-center gap-2.5"><BagIcon className="h-4 w-4" />Todo</span></Link>
              {cats.map((c) => (
                <Link key={c.id} href={`/?categoria=${c.slug}`} className={drawerLink}>
                  <span className="flex items-center gap-2.5"><CategoryIcon name={c.name} className="h-4 w-4 shrink-0" />{c.name}</span><span className="text-xs text-gray-400">{c.count}</span>
                </Link>
              ))}
            </nav>
            <hr className="my-3 border-doshi-100" />
            <p className="px-3 pb-1 text-xs font-black uppercase tracking-wider text-doshi-700">Mi cuenta</p>
            <nav className="space-y-0.5">
              {s ? (
                <>
                  {s.role === "ADMIN" && <Link href="/admin" className={`${drawerLink} text-doshi-700`}>⚙️ Panel de administrador</Link>}
                  <Link href="/cuenta" className={drawerLink}>👤 Mi cuenta y pedidos</Link>
                  <Link href="/carrito" className={drawerLink}>🛒 Carrito</Link>
                  <form action={logoutAction}><button className={`${drawerLink} w-full text-red-600 hover:bg-red-50`}>🚪 Cerrar sesión</button></form>
                </>
              ) : (
                <>
                  <Link href="/login" className={drawerLink}>🔑 Ingresar</Link>
                  <Link href="/registro" className={drawerLink}>✨ Crear cuenta</Link>
                </>
              )}
            </nav>
            <hr className="my-3 border-doshi-100" />
            <p className="px-3 pb-1 text-xs font-black uppercase tracking-wider text-doshi-700">Ayuda</p>
            <nav className="space-y-0.5">
              <Link href="/ayuda#preguntas" className={drawerLink}>❓ Preguntas frecuentes</Link>
              <Link href="/ayuda#asesor" className={drawerLink}>💬 Ayuda con un asesor</Link>
            </nav>
          </Drawer>
        </div>

        <Link href="/" className="shrink-0"><Logo /></Link>
        <div className="order-3 w-full md:order-none md:flex-1"><SearchBar /></div>
        <nav className="ml-auto flex items-center gap-1 md:ml-0">
          {s ? (
            <details data-dropdown className="group relative hidden md:block">
              <summary className="btn-ghost cursor-pointer list-none">
                <UserIcon /> <span className="max-w-[10rem] truncate">{s.name.split(" ")[0]}</span>
              </summary>
              <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-doshi-100 bg-white py-1 shadow-lg">
                {s.role === "ADMIN" && <Link href="/admin" className="block px-4 py-2 text-sm font-semibold text-doshi-700 hover:bg-doshi-50">Panel de administrador</Link>}
                <Link href="/cuenta" className="block px-4 py-2 text-sm hover:bg-doshi-50">Mi cuenta y pedidos</Link>
                <form action={logoutAction}><button className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50">Cerrar sesión</button></form>
              </div>
            </details>
          ) : (
            <>
              <Link href="/login" className="btn-ghost hidden md:inline-flex"><UserIcon /> Ingresar</Link>
              <Link href="/registro" className="btn-secondary hidden md:inline-flex">Crear cuenta</Link>
            </>
          )}
          <CartButton />
        </nav>
      </div>
    </header>
  );
}
