import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart-context";
import { AuthProvider } from "@/components/auth-context";
import { DropdownAutoClose } from "@/components/dropdown-autoclose";
import { NavProgress } from "@/components/loading/nav-progress";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import { getThemePref } from "@/lib/theme";
import { getBrand } from "@/lib/brand";
import { BrandProvider } from "@/components/brand-context";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrand();
  return {
    title: { default: "Doshi Store", template: "%s · Doshi Store" },
    description: "Tienda oficial de Doshi: mugs, camisetas, pines, stickers y más.",
    // Ícono de la pestaña del navegador: el logo subido por el admin
    ...(brand.src || brand.srcDark
      ? { icons: { icon: [
          ...(brand.src ? [{ url: brand.src, media: brand.srcDark ? "(prefers-color-scheme: light)" : undefined }] : []),
          ...(brand.srcDark ? [{ url: brand.srcDark, media: brand.src ? "(prefers-color-scheme: dark)" : undefined }] : []),
        ] } }
      : {}),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const user = s ? { id: s.sub, name: s.name, role: s.role } : null;
  const theme = await getThemePref();
  const brand = await getBrand();
  return (
    <html lang="es" data-theme-pref={theme} className={theme === "dark" ? "dark" : undefined} suppressHydrationWarning>
      <head>
        {theme === "system" && (
          // Modo automático: sigue la configuración del celular/computador (sin parpadeo al cargar)
          <script dangerouslySetInnerHTML={{ __html: `try{var m=matchMedia('(prefers-color-scheme: dark)');var f=function(){document.documentElement.classList.toggle('dark',m.matches)};f();m.addEventListener('change',f)}catch(e){}` }} />
        )}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" />
      </head>
      <body className="min-h-screen font-sans print:min-h-0">
        <Suspense fallback={null}><NavProgress /></Suspense>
        <BrandProvider value={{ src: brand.src, srcDark: brand.srcDark, mode: brand.mode }}>
          <AuthProvider user={user}>
            <CartProvider>{children}</CartProvider>
            <DropdownAutoClose />
          </AuthProvider>
        </BrandProvider>
      </body>
    </html>
  );
}
