import { Suspense } from "react";
import { Header } from "@/components/header";
import { ScrollTopOnReload } from "@/components/scroll-top-on-reload";
import { Footer } from "@/components/footer";
import { isDemoPayments, isWompiSandbox } from "@/lib/wompi";
import { ChatWidget } from "@/components/chat-widget";
import { VisitTracker } from "@/components/visit-tracker";
import { CommunityWidget } from "@/components/community-widget";
import Link from "next/link";
import { getActivePromoBar } from "@/lib/promo";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const promo = await getActivePromoBar();
  const { wompiOffered } = await import("@/lib/transfer");
  const wompi = await wompiOffered();
  const promoCls = promo?.style === "pink" ? "bg-pink-500 text-white" : promo?.style === "dark" ? "bg-doshi-950 text-doshi-100" : "bg-doshi-600 text-white";
  return (
    <div className="flex min-h-screen flex-col">
      {isDemoPayments() && (
        <div className="bg-amber-400 px-4 py-1.5 text-center text-xs font-bold text-amber-950">
          🧪 Tienda en modo de prueba: los pagos son simulados y no se cobra dinero real.
        </div>
      )}
      {wompi && isWompiSandbox() && (
        <div className="bg-amber-400 px-4 py-1.5 text-center text-xs font-bold text-amber-950">
          🧪 Pagos de prueba con Wompi (sandbox): no se cobra dinero real. Usa los datos de prueba de Wompi.
        </div>
      )}
      {promo && (
        <div className={`px-4 py-2 text-center text-sm font-bold ${promoCls}`}>
          {promo.link ? <Link href={promo.link} className="underline-offset-2 hover:underline">{promo.text}</Link> : promo.text}
        </div>
      )}
      <Suspense><Header /></Suspense>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
      <Footer />
      <ChatWidget />
      <CommunityWidget />
      <VisitTracker />
      <ScrollTopOnReload />
    </div>
  );
}
