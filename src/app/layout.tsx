import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart-context";
import { AuthProvider } from "@/components/auth-context";
import { DropdownAutoClose } from "@/components/dropdown-autoclose";
import { NavProgress } from "@/components/loading/nav-progress";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import { getThemePref } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: "Doshi Store", template: "%s · Doshi Store" },
  description: "Tienda oficial de Doshi: mugs, camisetas, pines, stickers y más.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const user = s ? { id: s.sub, name: s.name, role: s.role } : null;
  const theme = await getThemePref();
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
        <AuthProvider user={user}>
          <CartProvider>{children}</CartProvider>
          <DropdownAutoClose />
        </AuthProvider>
      </body>
    </html>
  );
}
