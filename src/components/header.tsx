import Link from "next/link";
import { getSession } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "./logo";
import { CartButton } from "./cart-button";
import { SearchBar } from "./search-bar";
import { UserIcon } from "./icons";

export async function Header() {
  const s = await getSession();
  return (
    <header className="sticky top-0 z-30 border-b border-doshi-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 md:flex-nowrap md:gap-6">
        <Link href="/" className="shrink-0"><Logo /></Link>
        <div className="order-3 w-full md:order-none md:flex-1"><SearchBar /></div>
        <nav className="ml-auto flex items-center gap-1 md:ml-0">
          {s ? (
            <details className="group relative">
              <summary className="btn-ghost cursor-pointer list-none">
                <UserIcon /> <span className="hidden max-w-[10rem] truncate sm:inline">{s.name.split(" ")[0]}</span>
              </summary>
              <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-doshi-100 bg-white py-1 shadow-lg">
                {s.role === "ADMIN" && <Link href="/admin" className="block px-4 py-2 text-sm font-semibold text-doshi-700 hover:bg-doshi-50">Panel de administrador</Link>}
                <Link href="/cuenta" className="block px-4 py-2 text-sm hover:bg-doshi-50">Mi cuenta y pedidos</Link>
                <form action={logoutAction}><button className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50">Cerrar sesión</button></form>
              </div>
            </details>
          ) : (
            <>
              <Link href="/login" className="btn-ghost"><UserIcon /> <span className="hidden sm:inline">Ingresar</span></Link>
              <Link href="/registro" className="btn-secondary hidden sm:inline-flex">Crear cuenta</Link>
            </>
          )}
          <CartButton />
        </nav>
      </div>
    </header>
  );
}
