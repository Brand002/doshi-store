import { Suspense } from "react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { isDemoPayments } from "@/lib/wompi";
import { ChatWidget } from "@/components/chat-widget";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      {isDemoPayments() && (
        <div className="bg-amber-400 px-4 py-1.5 text-center text-xs font-bold text-amber-950">
          🧪 Tienda en modo de prueba: los pagos son simulados y no se cobra dinero real.
        </div>
      )}
      <Suspense><Header /></Suspense>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
      <Footer />
      <ChatWidget />
    </div>
  );
}
