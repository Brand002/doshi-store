import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart-context";
import { AuthProvider } from "@/components/auth-context";
import { DropdownAutoClose } from "@/components/dropdown-autoclose";
import { NavProgress } from "@/components/loading/nav-progress";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import { getThemePref } from "@/lib/theme";
import { getBrandState } from "@/lib/brand";
import { resolveImage } from "@/lib/appearance";
import { BrandProvider } from "@/components/brand-context";
import { CategoryIconsProvider } from "@/components/category-icon";
import { getCategoryIconMap } from "@/lib/queries";
import { fontsHref } from "@/lib/rich-text";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrandState();
  const fav = resolveImage("favicon", brand.appearance.places.favicon.use, brand.images);
  const t = brand.appearance.texts;
  const name = `${t.nameA}${t.nameB ? " " + t.nameB : ""}`.trim() || "Doshi Store";
  return {
    title: { default: name, template: `%s · ${name}` },
    description: "Tienda oficial de Doshi: mugs, camisetas, pines, stickers y más.",
    // Ícono de la pestaña del navegador: el logo subido por el admin
    ...(typeof fav === "object"
      ? { icons: { icon: fav.light === fav.dark ? fav.light! : [
          { url: fav.light!, media: "(prefers-color-scheme: light)" },
          { url: fav.dark!, media: "(prefers-color-scheme: dark)" },
        ] } }
      : {}),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const user = s ? { id: s.sub, name: s.name, role: s.role } : null;
  const theme = await getThemePref();
  const [brand, catIcons] = await Promise.all([getBrandState(), getCategoryIconMap()]);
  return (
    <html lang="es" data-theme-pref={theme} className={theme === "dark" ? "dark" : undefined} suppressHydrationWarning>
      <head>
        {theme === "system" && (
          // Modo automático: sigue la configuración del celular/computador (sin parpadeo al cargar)
          <script dangerouslySetInnerHTML={{ __html: `try{var m=matchMedia('(prefers-color-scheme: dark)');var f=function(){document.documentElement.classList.toggle('dark',m.matches)};f();m.addEventListener('change',f)}catch(e){}` }} />
        )}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:ital,wght@0,400;0,600;0,700;0,800;0,900;1,400;1,800&display=swap" />
        {/* Tipografías elegidas en los textos del banner (solo las que se usan) */}
        {fontsHref(brand.appearance.rich) && <link rel="stylesheet" href={fontsHref(brand.appearance.rich)!} />}
      </head>
      <body className="min-h-screen font-sans print:min-h-0">
        <Suspense fallback={null}><NavProgress /></Suspense>
        <BrandProvider value={brand}>
          <CategoryIconsProvider value={catIcons}>
            <AuthProvider user={user}>
              <CartProvider>{children}</CartProvider>
              <DropdownAutoClose />
            </AuthProvider>
          </CategoryIconsProvider>
        </BrandProvider>
      </body>
    </html>
  );
}
