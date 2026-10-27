// Pasarela SIMULADA para probar en local sin llaves de Wompi. Se desactiva sola cuando configuras las llaves.
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { requireUser } from "@/lib/auth";
import { applyTransaction, isDemoPayments } from "@/lib/wompi";
import { formatCOP } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pasarela de prueba" };

async function pay(fd: FormData) {
  "use server";
  if (!isDemoPayments()) notFound();
  const user = await requireUser("/cuenta");
  const ref = String(fd.get("ref"));
  const o = await db.query.orders.findFirst({ where: and(eq(orders.reference, ref), eq(orders.userId, user.id)) });
  if (!o) notFound();
  const status = fd.get("result") === "APPROVED" ? "APPROVED" : "DECLINED";
  await applyTransaction({
    id: `DEMO-${Date.now()}`, reference: o.reference, status,
    amount_in_cents: o.total * 100, currency: "COP", payment_method_type: String(fd.get("method") || "CARD"),
  });
  redirect(`/pedido/resultado?demo=${encodeURIComponent(o.reference)}`);
}

export default async function DemoPayPage({ searchParams }: { searchParams: { ref?: string } }) {
  if (!isDemoPayments()) notFound();
  const user = await requireUser("/cuenta");
  const o = searchParams.ref
    ? await db.query.orders.findFirst({ where: and(eq(orders.reference, searchParams.ref), eq(orders.userId, user.id)) })
    : null;
  if (!o) notFound();
  if (o.status !== "PENDING_PAYMENT") redirect(`/cuenta/pedidos/${o.id}`);

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-4 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 p-3 text-center text-sm font-bold text-amber-800">
        🧪 PASARELA DE PRUEBA — no se cobra dinero real.<br />
        <span className="font-normal">Configura tus llaves de Wompi en .env para usar la pasarela real.</span>
      </div>
      <form action={pay} className="card space-y-5 p-6">
        <input type="hidden" name="ref" value={o.reference} />
        <div className="text-center">
          <p className="text-sm text-gray-500">Pedido {o.reference}</p>
          <p className="text-3xl font-black text-doshi-900">{formatCOP(o.total)}</p>
        </div>
        <fieldset className="space-y-2">
          <legend className="label">Medio de pago</legend>
          {[["PSE", "🏦 PSE (débito desde cuenta bancaria)"], ["CARD", "💳 Tarjeta Visa / Mastercard"], ["NEQUI", "📱 Nequi"]].map(([v, l], i) => (
            <label key={v} className="flex cursor-pointer items-center gap-3 rounded-xl border border-doshi-200 p-3 has-[:checked]:border-doshi-600 has-[:checked]:bg-doshi-50">
              <input type="radio" name="method" value={v} defaultChecked={i === 0} className="accent-doshi-600" /> <span className="text-sm font-semibold">{l}</span>
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <button name="result" value="DECLINED" className="btn-secondary">Simular rechazo</button>
          <button name="result" value="APPROVED" className="btn-primary">Aprobar pago ✔</button>
        </div>
      </form>
    </div>
  );
}
