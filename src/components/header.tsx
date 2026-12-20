import Link from "next/link";
import { CommunityHint, OpenCommunityButton } from "./community-widget";
import { getSession } from "@/lib/auth";
import { getCategoriesWithCount } from "@/lib/queries";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "./logo";
import { CartButton } from "./cart-button";
import { SearchBar } from "./search-bar";
import { Drawer } from "./drawer";
import { ThemeMenu, ThemeSelector } from "./theme-selector";
import { getThemePref } from "@/lib/theme";
import { UserIcon, BagIcon, BoxIcon, CartIcon, ChatIcon, GearIcon, HelpIcon, LogoutIcon } from "./icons";
import { CategoryIcon } from "./category-icon";

export async function Header() {
  const [s, cats, theme] = await Promise.all([getSession(), getCategoriesWithCount(), getThemePref()]);
  const initial = (s?.name.trim()[0] ?? "?").toUpperCase();
  const drawerLink = "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-doshi-100";

  return (
    <header className="sticky top-0 z-30 border-b border-doshi-100 bg-white/90 backdrop-blur">
      {/* Celular: una sola fila (menú · logo · cuenta y carrito) y el buscador debajo; el logo se encoge para caber */}
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 px-3 py-3 min-[380px]:gap-2 min-[380px]:px-4 md:flex md:flex-nowrap md:gap-6">
        {/* Menú hamburguesa (solo celular) */}
        <div className="md:hidden">
          <Drawer title={<Logo />}>
            {/* Cuenta del usuario: lo primero que se ve al abrir el menú */}
            {s ? (
              <div className="mb-3 rounded-2xl bg-gradient-to-br from-doshi-600 to-doshi-800 p-4 text-white shadow-md">
                <Link href="/cuenta?seccion=datos" className="flex items-center gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-xl font-black text-doshi-700">{initial}</span>
                  <span className="min-w-0">
                    <span className="block text-xs text-doshi-100">Hola,</span>
                    <span className="block truncate text-lg font-black leading-tight">{s.name}</span>
                    <span className="text-xs font-semibold text-doshi-100 underline-offset-2">Ver mi perfil ›</span>
                  </span>
                </Link>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link href="/cuenta?seccion=pedidos" className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2 text-sm font-bold hover:bg-white/25"><BoxIcon className="h-4 w-4" />Mis pedidos</Link>
                  <Link href="/carrito" className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2 text-sm font-bold hover:bg-white/25"><CartIcon className="h-4 w-4" />Carrito</Link>
                </div>
                {s.role === "ADMIN" && (
                  <Link href="/admin" className="mt-2 flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-sm font-bold text-doshi-800 hover:bg-doshi-50"><GearIcon className="h-4 w-4" />Panel de administrador</Link>
                )}
              </div>
            ) : (
              <div className="mb-3 rounded-2xl border border-doshi-100 bg-doshi-50 p-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-doshi-600 shadow-sm"><UserIcon className="h-6 w-6" /></span>
                  <div>
                    <p className="font-black text-doshi-950">Tu cuenta</p>
                    <p className="text-xs text-gray-600">Ingresa para comprar y ver tus pedidos.</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link href="/login" className="btn-primary whitespace-nowrap px-2 py-2 text-sm">Ingresar</Link>
                  <Link href="/registro" className="btn-secondary whitespace-nowrap px-2 py-2 text-sm">Crear cuenta</Link>
                </div>
              </div>
            )}

            <Link href="/comunidad" className="mb-3 flex items-center gap-3 rounded-2xl border border-doshi-200 bg-doshi-100 px-4 py-3 text-doshi-900 transition hover:bg-doshi-200">
              <span className="text-2xl leading-none">🐾</span>
              <span className="min-w-0 flex-1"><span className="block font-black">Chat de los doshis</span><span className="block text-xs text-doshi-700">Habla con la comunidad</span></span>
              <ChatIcon className="h-5 w-5 shrink-0 text-doshi-600" />
            </Link>

            <div className="mb-3 px-1">
              <p className="px-2 pb-1.5 text-xs font-black uppercase tracking-wider text-doshi-700">Apariencia</p>
              <ThemeSelector initial={theme} hint={false} />
            </div>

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
            <p className="px-3 pb-1 text-xs font-black uppercase tracking-wider text-doshi-700">Ayuda</p>
            <nav className="space-y-0.5">
              <Link href="/ayuda#preguntas" className={drawerLink}><span className="flex items-center gap-2.5"><HelpIcon className="h-4 w-4" />Preguntas frecuentes</span></Link>
              <Link href="/ayuda#asesor" className={drawerLink}><span className="flex items-center gap-2.5"><ChatIcon className="h-4 w-4" />Ayuda con un asesor</span></Link>
            </nav>
            {s && (
              <>
                <hr className="my-3 border-doshi-100" />
                <form action={logoutAction}><button className={`${drawerLink} w-full text-red-600 hover:bg-red-50`}><span className="flex items-center gap-2.5"><LogoutIcon className="h-4 w-4" />Cerrar sesión</span></button></form>
              </>
            )}
          </Drawer>
        </div>

        <Link href="/" className="flex min-w-0 items-center overflow-hidden md:shrink-0 md:overflow-visible"><Logo compact /></Link>
        <div className="order-3 col-span-3 w-full md:order-none md:flex-1"><SearchBar /></div>
        <nav className="flex shrink-0 items-center gap-1 justify-self-end">
          <div className="hidden md:block"><ThemeMenu initial={theme} /></div>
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
          {/* Chat de la comunidad: siempre visible */}
          <span className="relative">
            <OpenCommunityButton className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-doshi-100 px-2.5 text-sm font-black text-doshi-800 transition hover:bg-doshi-200">
              <span className="text-lg leading-none">🐾</span><span className="hidden lg:inline">Chat doshis</span>
            </OpenCommunityButton>
            <CommunityHint />
          </span>
          {/* Celular: acceso directo al perfil, al lado del carrito */}
          <Link href={s ? "/cuenta" : "/login"} aria-label={s ? "Mi cuenta" : "Ingresar"}
            className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl px-1 text-doshi-900 transition hover:bg-doshi-100 md:hidden">
            {s ? <span className="grid h-8 w-8 place-items-center rounded-full bg-doshi-600 text-sm font-black text-white">{initial}</span> : <UserIcon className="h-6 w-6" />}
          </Link>
          <CartButton />
        </nav>
      </div>
    </header>
  );
}
