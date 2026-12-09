"use client";
import { Spinner } from "@/components/forms/submit-button";
import { ConsentFields } from "@/components/forms/consent-fields";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { openPaymentTab, sendToPayment } from "@/lib/payment-tab";
import { useCart } from "@/components/cart-context";
import { ProfileFields } from "@/components/forms/profile-fields";
import { formatCOP } from "@/lib/utils";

type U = { name: string; email: string; phone: string | null; documentType: string | null; documentNumber: string | null; address: string | null; city: string | null; department: string | null; country: string | null; postalCode: string | null };

export function CheckoutForm({ user, shippingCost, freeFrom, wompiConfigured, demo, needsConsent = false, transfer = false }: { user: U; shippingCost: number; freeFrom: number; wompiConfigured: boolean; demo: boolean; needsConsent?: boolean; transfer?: boolean }) {
  const { items, subtotal, ready } = useCart();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number; message: string } | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [checking, setChecking] = useState(false);
  const shipping = subtotal === 0 ? 0 : freeFrom > 0 && subtotal >= freeFrom ? 0 : shippingCost;

  async function applyCoupon() {
    if (!couponInput.trim()) return;
    setChecking(true); setCouponMsg(null);
    const r = await fetch("/api/coupons", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponInput, items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })) }) })
      .then((x) => x.json()).catch(() => ({ ok: false, message: "No se pudo revisar el cupón" }));
    setChecking(false);
    if (r.ok) { setCoupon({ code: r.code, discount: r.discount, message: r.message }); setCouponMsg({ text: r.message }); }
    else { setCoupon(null); setCouponMsg({ text: r.message, bad: true }); }
  }
  const discount = coupon?.discount ?? 0;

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
    const tab = transfer ? null : openPaymentTab();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? "");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, size: i.size ?? undefined })),
          shipping: {
            name: get("name"), phone: get("phone"), documentType: get("documentType"), documentNumber: get("documentNumber"),
            address: get("address"), city: get("city"), department: get("department"), country: get("country"), postalCode: get("postalCode"),
          },
          notes: get("notes"),
          saveProfile: fd.get("saveProfile") === "on",
          coupon: coupon?.code,
          acceptLegal: fd.get("acceptTerms") === "on" && fd.get("acceptPrivacy") === "on",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo crear el pedido");
      // Transferencia: la página con el QR se abre aquí mismo
      if (data.transfer) { tab?.close(); router.push(data.checkoutUrl); return; }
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
        {needsConsent && <ConsentFields marketing={false} context="hacer tu compra" />}
      </section>

      <aside className="card h-fit space-y-3 p-6 lg:sticky lg:top-24">
        <h2 className="text-lg font-black">Tu pedido</h2>
        <ul className="divide-y divide-doshi-100 text-sm">
          {items.map((i) => (
            <li key={i.size ? `${i.productId}::${i.size}` : i.productId} className="flex justify-between gap-3 py-2"><span>{i.quantity} × {i.name}{i.size ? ` · Talla ${i.size}` : ""}</span><span className="font-bold">{formatCOP(i.price * i.quantity)}</span></li>
          ))}
        </ul>
        <div className="flex justify-between text-sm"><span>Subtotal</span><span className="font-bold">{formatCOP(subtotal)}</span></div>
        <div className="flex justify-between text-sm"><span>Envío</span><span className="font-bold">{shipping === 0 ? "Gratis" : formatCOP(shipping)}</span></div>
        {discount > 0 && <div className="flex justify-between text-sm text-emerald-700"><span>Descuento ({coupon!.code})</span><span className="font-bold">−{formatCOP(discount)}</span></div>}
        <div className="space-y-1">
          <div className="flex gap-2">
            <input value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="¿Tienes un cupón?" className="input py-2" maxLength={20}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } }} />
            {coupon
              ? <button type="button" className="btn-ghost px-3 text-xs" onClick={() => { setCoupon(null); setCouponInput(""); setCouponMsg(null); }}>Quitar</button>
              : <button type="button" className="btn-secondary px-3 text-xs" disabled={checking || !couponInput.trim()} onClick={applyCoupon}>{checking ? "…" : "Aplicar"}</button>}
          </div>
          {couponMsg && <p className={`text-xs font-semibold ${couponMsg.bad ? "text-red-600" : "text-emerald-700"}`}>{couponMsg.text}</p>}
        </div>
        <div className="flex justify-between border-t border-doshi-100 pt-3 text-lg"><span className="font-bold">Total</span><span className="font-black text-doshi-800">{formatCOP(subtotal + shipping - discount)}</span></div>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        {transfer ? (
          <>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">{loading ? <><Spinner />Creando tu pedido…</> : "Continuar al pago 🔒"}</button>
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              <span className="badge bg-doshi-100 text-doshi-800">Bre-B</span>
              <span className="badge bg-pink-100 text-pink-800">Nequi</span>
              <span className="badge bg-yellow-100 text-yellow-800">Bancolombia</span>
              <span className="badge bg-sky-100 text-sky-800">Todos los bancos</span>
            </div>
            <p className="text-center text-xs text-gray-500">Pagas con transferencia desde la app de tu banco (QR o llave) y nos envías el comprobante. Sin costos extra.</p>
          </>
        ) : (
          <>
            {demo ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">🧪 <b>Modo de prueba:</b> no hay llaves de Wompi, se abrirá una pasarela simulada (no se cobra nada).</p>
              : !wompiConfigured && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">⚠️ Configura las llaves de Wompi en el archivo .env para habilitar los pagos.</p>}
            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">{loading ? <><Spinner />Abriendo Wompi…</> : "Pagar con Wompi 🔒"}</button>
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              <span className="badge bg-doshi-100 text-doshi-800">PSE</span>
              <span className="badge bg-blue-100 text-blue-800">VISA</span>
              <span className="badge bg-orange-100 text-orange-800">Mastercard</span>
              <span className="badge bg-pink-100 text-pink-800">Nequi</span>
            </div>
            <p className="text-center text-xs text-gray-500">El pago seguro de Wompi (Bancolombia) se abrirá en una pestaña nueva; la tienda sigue abierta aquí.</p>
          </>
        )}
      </aside>
    </form>
  );
}
