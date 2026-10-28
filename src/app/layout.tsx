import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart-context";
import { AuthProvider } from "@/components/auth-context";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "Doshi Store", template: "%s · Doshi Store" },
  description: "Tienda oficial de Doshi: mugs, camisetas, pines, stickers y más.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const user = s ? { id: s.sub, name: s.name, role: s.role } : null;
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" />
      </head>
      <body className="min-h-screen font-sans">
        <AuthProvider user={user}>
          <CartProvider>{children}</CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
