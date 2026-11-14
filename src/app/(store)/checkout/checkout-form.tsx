"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { openPaymentTab, sendToPayment } from "@/lib/payment-tab";
import { useCart } from "@/components/cart-context";
import { ProfileFields } from "@/components/forms/profile-fields";
import { formatCOP } from "@/lib/utils";

type U = { name: string; email: string; phone: string | null; documentType: string | null; documentNumber: string | null; address: string | null; city: string | null; department: string | null; country: string | null; postalCode: string | null };

export function CheckoutForm({ user, shippingCost, freeFrom, wompiConfigured, demo }: { user: U; shippingCost: number; freeFrom: number; wompiConfigured: boolean; demo: boolean }) {
  const { items, subtotal, ready } = useCart();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const shipping = subtotal === 0 ? 0 : freeFrom > 0 && subtotal >= freeFrom ? 0 : shippingCost;

  if (!ready) return null;
  if (items.length === 0)
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <p className="font-bold">Tu carrito está vacío.</p>
        <Link href="/" className="btn-primary mt-4">Ir a la tienda</Link>
      </div>
    );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    // La pestaña de pago se abre YA (en el clic) para que el navegador no la bloquee
    const tab = openPaymentTab();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? "");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          shipping: {
            name: get("name"), phone: get("phone"), documentType: get("documentType"), documentNumber: get("documentNumber"),
            address: get("address"), city: get("city"), department: get("department"), country: get("country"), postalCode: get("postalCode"),
          },
          notes: get("notes"),
          saveProfile: fd.get("saveProfile") === "on",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo crear el pedido");
      // El pago de Wompi se abre en otra pestaña; esta queda esperando la confirmación
      if (sendToPayment(tab, data.checkoutUrl)) router.push(`/pedido/esperando?id=${data.orderId}`);
    } catch (err) {
      tab?.close();
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <section className="card space-y-5 p-6">
        <div>
          <h1 className="text-2xl font-black text-doshi-950">Datos de envío</h1>
          <p className="text-sm text-gray-500">Comprando como <b>{user.email}</b></p>
        </div>
        <ProfileFields u={user} />
        <div><label className="label">Notas para el pedido (opcional)</label><textarea name="notes" rows={2} className="input" placeholder="Ej: dejar en portería" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="saveProfile" defaultChecked className="h-4 w-4 accent-doshi-600" /> Guardar estos datos en mi cuenta</label>
      </section>

      <aside className="card h-fit space-y-3 p-6 lg:sticky lg:top-24">
        <h2 className="text-lg font-black">Tu pedido</h2>
        <ul className="divide-y divide-doshi-100 text-sm">
          {items.map((i) => (
            <li key={i.productId} className="flex justify-between gap-3 py-2"><span>{i.quantity} × {i.name}</span><span className="font-bold">{formatCOP(i.price * i.quantity)}</span></li>
          ))}
        </ul>
        <div className="flex justify-between text-sm"><span>Subtotal</span><span className="font-bold">{formatCOP(subtotal)}</span></div>
        <div className="flex justify-between text-sm"><span>Envío</span><span className="font-bold">{shipping === 0 ? "Gratis" : formatCOP(shipping)}</span></div>
        <div className="flex justify-between border-t border-doshi-100 pt-3 text-lg"><span className="font-bold">Total</span><span className="font-black text-doshi-800">{formatCOP(subtotal + shipping)}</span></div>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        {demo ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">🧪 <b>Modo de prueba:</b> no hay llaves de Wompi, se abrirá una pasarela simulada (no se cobra nada).</p>
          : !wompiConfigured && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">⚠️ Configura las llaves de Wompi en el archivo .env para habilitar los pagos.</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">{loading ? "Abriendo Wompi…" : "Pagar con Wompi 🔒"}</button>
        <div className="flex flex-wrap justify-center gap-1.5 pt-1">
          <span className="badge bg-doshi-100 text-doshi-800">PSE</span>
          <span className="badge bg-blue-100 text-blue-800">VISA</span>
          <span className="badge bg-orange-100 text-orange-800">Mastercard</span>
          <span className="badge bg-pink-100 text-pink-800">Nequi</span>
        </div>
        <p className="text-center text-xs text-gray-500">El pago seguro de Wompi (Bancolombia) se abrirá en una pestaña nueva; la tienda sigue abierta aquí.</p>
      </aside>
    </form>
  );
}
