import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { db, orders, products } from "@/db";
import { formatCOP, formatDate, productImage } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { OrderTimeline } from "@/components/order-timeline";
import { OrderUpdateForm, PrintButton } from "./order-form";
import { OrderMenu } from "../order-menu";
import { generateGuideForOrderAction } from "@/app/actions/shipments";
import { invoicePath, isPaidOrder } from "@/lib/invoices";
import { approveTransferAction, rejectTransferAction } from "@/app/actions/transfer";
import { ConfirmButton } from "@/app/admin/confirm-button";
import { EcPanel } from "./ec-panel";
import { openOrderChatAction } from "@/app/actions/order-chat";
import { ecKeySet, getEcSettings, hasFragile, nextPickupDate, orderWeightKg } from "@/lib/envioclick";

export default async function AdminOrderDetail({ params }: { params: { id: string } }) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, params.id), with: { items: true, shipments: true, invoice: { columns: { number: true, issuedAt: true, sentAt: true } }, proofs: { columns: { id: true, mime: true, status: true, source: true, createdAt: true, reviewNote: true, reviewedBy: true }, orderBy: (p, { desc }) => [desc(p.createdAt)] }, user: { columns: { email: true, name: true } } } });
  if (!o) notFound();
  const [ec, fragile] = await Promise.all([getEcSettings(), hasFragile(o.items)]);
  const ow = await orderWeightKg(o.items, ec);
  // Miniaturas de los productos del pedido (foto principal actual de cada producto)
  const pids = [...new Set(o.items.map((i) => i.productId).filter(Boolean))] as string[];
  const pics = pids.length ? await db.select({ id: products.id, imageUrl: products.imageUrl, imageMime: products.imageMime, updatedAt: products.updatedAt }).from(products).where(inArray(products.id, pids)) : [];
  const thumb = new Map(pics.map((p) => [p.id, productImage(p)]));
  const units = o.items.reduce((a, i) => a + i.quantity, 0);
  const toSign = o.items.filter((i) => i.firma).reduce((a, i) => a + i.quantity, 0);
  const toDedicate = o.items.filter((i) => i.dedicatoria).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/pedidos" className="text-sm font-semibold text-doshi-700">← Pedidos</Link>
        <div className="flex items-center gap-2">
          {(o.invoice || isPaidOrder(o)) && <a href={invoicePath(o.id)} target="_blank" rel="noopener" className="btn-secondary" title={o.invoice ? `Comprobante ${o.invoice.number}` : "Comprobante de compra"}>📄 Comprobante</a>}
          <PrintButton />
          <OrderMenu id={o.id} reference={o.reference} status={o.status} showDetail={false} redirectOnDelete />
        </div>
      </div>
      {/* Encabezado que solo sale en la hoja impresa */}
      <div className="hidden items-end justify-between border-b-2 border-gray-800 pb-2 print:flex">
        <div><p className="text-lg font-black">Doshi Store</p><p className="text-sm font-bold uppercase tracking-wider">Orden de alistamiento</p></div>
        <p className="text-right text-xs">Impresa: {formatDate(new Date())}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-black text-doshi-950">{o.reference}</h1>
        <StatusBadge status={o.status} />
      </div>
      <div className="print:hidden"><OrderTimeline status={o.status} /></div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px] print:block">
        <div className="space-y-6">
          {(o.proofs.length > 0 || o.status === "PAYMENT_REVIEW") && (
            <section className={`card space-y-4 p-5 print:hidden ${o.status === "PAYMENT_REVIEW" ? "ring-2 ring-sky-300" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-black">🧾 Comprobante de transferencia</h2>
                {o.status === "PAYMENT_REVIEW" && <span className="badge bg-sky-100 text-sky-800">Por verificar</span>}
              </div>
              {o.status === "PAYMENT_REVIEW" && (
                <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Revisa en la app de tu banco que llegó una transferencia por <b>{formatCOP(o.total)}</b> (idealmente con la referencia <b>{o.reference}</b>). Solo aprueba si el dinero ya está en tu cuenta.</p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {o.proofs.map((p) => (
                  <a key={p.id} href={`/api/payment-proofs/${p.id}`} target="_blank" rel="noopener" className="block rounded-xl border border-gray-200 p-2 hover:border-doshi-300">
                    {p.mime === "application/pdf"
                      ? <div className="grid h-40 place-items-center rounded-lg bg-gray-50 text-sm font-bold text-doshi-700">📄 Abrir PDF</div>
                      // eslint-disable-next-line @next/next/no-img-element
                      : <img src={`/api/payment-proofs/${p.id}`} alt="Comprobante" className="h-56 w-full rounded-lg bg-gray-50 object-contain" />}
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-gray-500">{formatDate(p.createdAt)} · {p.source === "chat" ? "por el chat" : "en la web"}</span>
                      <span className={`badge ${p.status === "approved" ? "bg-emerald-100 text-emerald-800" : p.status === "rejected" ? "bg-red-100 text-red-700" : "bg-sky-100 text-sky-800"}`}>{p.status === "approved" ? `Aprobado${p.reviewedBy ? ` · ${p.reviewedBy}` : ""}` : p.status === "rejected" ? "Rechazado" : "Pendiente"}</span>
                    </div>
                    {p.reviewNote && <p className="mt-1 text-xs text-red-700">Motivo: {p.reviewNote}</p>}
                  </a>
                ))}
              </div>
              {o.status === "PAYMENT_REVIEW" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <form action={approveTransferAction.bind(null, o.id)}>
                    <ConfirmButton message={`¿Confirmas que recibiste ${formatCOP(o.total)} del pedido ${o.reference}? Se marcará como pagado, se descontará el inventario y el cliente recibirá su comprobante.`} className="btn w-full bg-emerald-600 py-3 text-white hover:bg-emerald-700">✅ Aprobar pago</ConfirmButton>
                  </form>
                  <form action={rejectTransferAction.bind(null, o.id)} className="flex gap-2">
                    <input name="reason" maxLength={300} placeholder="Motivo (ej: no llegó el dinero)" className="input min-w-0 flex-1 py-2 text-sm" />
                    <ConfirmButton message="¿Rechazar el comprobante? El pedido vuelve a pendiente de pago y el cliente recibe el motivo por el chat." className="btn shrink-0 border border-red-200 bg-white text-red-700 hover:bg-red-50">Rechazar</ConfirmButton>
                  </form>
                </div>
              )}
            </section>
          )}
          <section className="card overflow-hidden">
            <h2 className="p-5 pb-2 text-lg font-black">Lista de alistamiento · {units} unidades</h2>
            {(toSign > 0 || toDedicate > 0) && (
              <p className="mx-5 mb-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                ✍️ Antes de empacar:{toSign > 0 && <> firmar <b>{toSign}</b> {toSign === 1 ? "unidad" : "unidades"}</>}{toSign > 0 && toDedicate > 0 && " ·"}{toDedicate > 0 && <> escribir <b>{toDedicate}</b> {toDedicate === 1 ? "dedicatoria" : "dedicatorias"} (texto abajo)</>}.
              </p>
            )}
            <div className="overflow-x-auto">
            <table className="w-full [&_td]:px-2 [&_th]:px-2 sm:[&_td]:px-4 sm:[&_th]:px-4">
              <thead className="bg-gray-50"><tr><th className="th w-10">✓</th><th className="th">Producto</th><th className="th text-right">Cant.</th><th className="th hidden text-right sm:table-cell">Precio</th><th className="th text-right">Subtotal</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {o.items.map((i, idx) => (
                  <tr key={i.id}><td className="td"><input type="checkbox" className="h-4 w-4 accent-doshi-600" /></td><td className="td font-semibold"><div className="flex items-center gap-3">{i.productId && thumb.get(i.productId) ? <ItemThumb src={thumb.get(i.productId)!} alt={i.name} up={o.items.length > 1 && idx === o.items.length - 1} /> : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-doshi-50 text-lg">📦</span>}<div className="min-w-0">{(i.size ? i.name.replace(` · Talla ${i.size}`, "") : i.name).replace(" · Con firma", "").replace(" · Con dedicatoria", "")}{i.size && <span className="ml-2 inline-block whitespace-nowrap rounded-md bg-doshi-600 px-2 py-0.5 text-xs font-black text-white">TALLA {i.size}</span>}
                    {i.firma && <span className="ml-2 inline-block whitespace-nowrap rounded-md bg-amber-500 px-2 py-0.5 text-xs font-black text-white">✍️ FIRMAR</span>}
                    {i.dedicatoria && <span className="ml-2 inline-block whitespace-nowrap rounded-md bg-pink-500 px-2 py-0.5 text-xs font-black text-white">💌 DEDICATORIA</span>}
                    {i.dedicatoria && <span className="mt-1.5 block whitespace-pre-wrap rounded-lg border-2 border-dashed border-pink-300 bg-pink-50 p-2 text-sm font-normal italic text-pink-900">“{i.dedicatoria}”</span>}
                    {i.extrasPrice > 0 && <span className="mt-1 block text-xs font-normal text-gray-500">Incluye {formatCOP(i.extrasPrice)} c/u de personalización</span>}</div></div></td><td className="td text-right text-lg font-black">{i.quantity}</td><td className="td hidden text-right sm:table-cell">{formatCOP(i.price)}</td><td className="td text-right font-bold">{formatCOP(i.price * i.quantity)}</td></tr>
                ))}
                <tr><td className="td hidden sm:table-cell" /><td colSpan={3} className="td text-right">Subtotal</td><td className="td text-right">{formatCOP(o.subtotal)}</td></tr>
                <tr><td className="td hidden sm:table-cell" /><td colSpan={3} className="td text-right">Envío</td><td className="td text-right">{o.shippingCost ? formatCOP(o.shippingCost) : "Gratis"}</td></tr>
                {o.discount > 0 && <tr><td className="td hidden sm:table-cell" /><td colSpan={3} className="td text-right text-emerald-700">Descuento{o.couponCode ? ` (cupón ${o.couponCode})` : ""}</td><td className="td text-right text-emerald-700">−{formatCOP(o.discount)}</td></tr>}
                <tr><td className="td hidden sm:table-cell" /><td colSpan={3} className="td text-right text-lg font-bold">Total</td><td className="td text-right text-lg font-black">{formatCOP(o.total)}</td></tr>
              </tbody>
            </table>
            </div>
          </section>
          {(o.invoice || isPaidOrder(o)) && (
            <section className="card flex flex-wrap items-center gap-4 p-5">
              <span className="grid h-14 w-12 shrink-0 place-items-center rounded-lg bg-red-500 text-xs font-black text-white shadow-sm">PDF</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-black">🧾 Comprobante de compra {o.invoice && <span className="font-mono text-base text-doshi-700">{o.invoice.number}</span>}</h2>
                <p className="text-xs text-gray-500">
                  {o.invoice ? <>Generado el {formatDate(o.invoice.issuedAt)} · {o.invoice.sentAt ? <>enviado al cliente por el chat el {formatDate(o.invoice.sentAt)}</> : "aún no se ha enviado por el chat"}</> : "Se genera al abrirlo (el pago ya está aprobado)."}
                  {" "}Es el mismo que recibe el cliente.
                </p>
              </div>
              <div className="flex gap-2">
                <a href={invoicePath(o.id)} target="_blank" rel="noopener" className="btn-primary px-4 py-2 text-sm">Ver</a>
                <a href={`${invoicePath(o.id)}?descargar=1`} className="btn-secondary px-4 py-2 text-sm">Descargar</a>
              </div>
            </section>
          )}

          <section className="card grid gap-6 p-5 sm:grid-cols-2">
            <div>
              <h2 className="mb-2 font-black">📦 Enviar a</h2>
              <p className="font-bold">{o.shipName}</p>
              {o.user && o.user.name.trim().toLowerCase() !== o.shipName.trim().toLowerCase() && (
                <p className="text-xs text-gray-500">Nombre actual de la cuenta: <b className="text-gray-700">{o.user.name}</b>{o.ecOrderId || o.shipments.length ? " (la guía salió con el nombre de arriba)" : ""}</p>
              )}
              <p className="text-sm">{o.shipAddress}</p>
              <p className="text-sm">{o.shipCity}, {o.shipDepartment}, {o.shipCountry} {o.shipPostalCode}</p>
              <p className="mt-2 text-sm">📞 {o.shipPhone}</p>
              <p className="text-sm">✉️ {o.shipEmail}</p>
              <p className="text-sm">🪪 {o.shipDocument}</p>
              {(() => {
                const digits = (o.shipPhone ?? "").replace(/\D/g, "");
                const wa = digits.length === 10 ? `57${digits}` : digits;
                const hi = `Hola ${o.shipName.split(" ")[0]}, te escribimos de Doshi Store sobre tu pedido ${o.reference}.`;
                return (
                  <div className="mt-3 flex flex-wrap gap-2 print:hidden">
                    <form action={openOrderChatAction}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <button type="submit" className="btn-primary px-3 py-1.5 text-sm">💬 Escribirle por el chat</button>
                    </form>
                    {wa.length >= 10 && <a href={`https://wa.me/${wa}?text=${encodeURIComponent(hi)}`} target="_blank" rel="noopener noreferrer" className="btn-secondary px-3 py-1.5 text-sm">🟢 WhatsApp</a>}
                    {o.shipEmail && <a href={`mailto:${o.shipEmail}?subject=${encodeURIComponent(`Tu pedido ${o.reference} · Doshi Store`)}`} className="btn-secondary px-3 py-1.5 text-sm">✉️ Correo</a>}
                  </div>
                );
              })()}
              {o.notes && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm"><b>Nota del cliente:</b> {o.notes}</p>}
            </div>
            <div>
              <h2 className="mb-2 font-black">💳 Pago</h2>
              <dl className="space-y-1 text-sm">
                <div><dt className="inline text-gray-500">{o.paymentMethod === "TRANSFER" || o.paymentMethod === "MANUAL" ? "Estado del pago: " : "Estado Wompi: "}</dt><dd className="inline font-bold">{({ IN_REVIEW: "En revisión", APPROVED: "Aprobado", REJECTED: "Rechazado", DECLINED: "Rechazado", PENDING: "Pendiente" } as Record<string, string>)[o.paymentStatus ?? ""] ?? o.paymentStatus ?? "—"}</dd></div>
                <div><dt className="inline text-gray-500">Medio: </dt><dd className="inline font-bold">{o.paymentMethod === "TRANSFER" ? "Transferencia (QR / llave)" : o.paymentMethod === "MANUAL" ? "Confirmado a mano por la tienda" : o.paymentMethod ?? "—"}</dd></div>
                <div><dt className="inline text-gray-500">Transacción: </dt><dd className="inline break-all font-mono text-xs">{o.wompiTransactionId ?? "—"}</dd></div>
                <div><dt className="inline text-gray-500">Pagado: </dt><dd className="inline">{o.paidAt ? formatDate(o.paidAt) : "—"}</dd></div>
                <div><dt className="inline text-gray-500">Creado: </dt><dd className="inline">{formatDate(o.createdAt)}</dd></div>
              </dl>
              {o.wompiTransactionId?.startsWith("DEMO-") && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm font-bold text-amber-800">🧪 Pago simulado (modo prueba): no se recibió dinero. No despaches este pedido.</p>}
              {o.paymentStatus === "AMOUNT_MISMATCH" && <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm font-bold text-red-700">⚠️ El monto pagado no coincide con el total. Revisa en el panel de Wompi.</p>}
            </div>
          </section>
        </div>

          {/* Control de alistamiento (solo en la hoja impresa) */}
          <section className="hidden grid-cols-3 gap-6 pt-10 text-sm print:grid">
            {["Alistado por", "Revisado por", "Fecha de despacho"].map((t) => <div key={t} className="border-t border-gray-800 pt-1">{t}</div>)}
          </section>
        <aside className="space-y-6 print:hidden">
          <EcPanel o={o} d={{ weight: o.shipQuote?.weightKg ?? ow.kg, length: ow.dims.length, width: ow.dims.width, height: ow.dims.height, requestPickup: ec.requestPickup, pickupDate: nextPickupDate(), sandbox: ec.sandbox, keySet: ecKeySet(), fragile }} />
          <section className="card space-y-3 p-5">
            <h2 className="text-lg font-black">📝 Guía manual</h2>
            {o.shipments[0] ? (
              <>
                <p className="text-sm"><span className="font-mono font-bold">{o.shipments[0].tracking}</span> · {o.shipments[0].carrier} · <span className="font-semibold">{o.shipments[0].status}</span></p>
                {!(+o.shipments[0].pkg.peso > 0) && <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-800">Falta el peso del paquete: complétalo antes de imprimir.</p>}
                <div className="grid gap-2">
                  {+o.shipments[0].pkg.peso > 0 && <Link href={`/admin/guias?guia=${o.shipments[0].id}&imprimir=1`} className="btn-primary w-full">🖨️ Imprimir guía</Link>}
                  <Link href={`/admin/guias?guia=${o.shipments[0].id}`} className="btn-secondary w-full">Ver o editar la guía</Link>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-gray-500">Guía para llenar a mano, por si despachas sin Envíoclick.</p>
                <form action={generateGuideForOrderAction}><input type="hidden" name="orderId" value={o.id} /><button className="btn-secondary w-full">Crear guía manual</button></form>
              </>
            )}
          </section>
          <OrderUpdateForm key={`${o.status}|${o.trackingNumber}|${o.carrier}`} o={o} />
        </aside>
      </div>
    </div>
  );
}

/** Miniatura del producto; al pasar el cursor (o tocarla) se agranda en un recuadro redondeado */
function ItemThumb({ src, alt, up = false }: { src: string; alt: string; up?: boolean }) {
  return (
    <span tabIndex={0} className="group relative h-11 w-11 shrink-0 cursor-zoom-in rounded-lg outline-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" className="h-11 w-11 rounded-lg border border-doshi-100 bg-white object-cover" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden className={`pointer-events-none invisible absolute left-12 z-40 h-40 w-40 max-w-none ${up ? "bottom-0" : "top-0"} scale-90 rounded-2xl border-4 border-white bg-white object-cover opacity-0 shadow-2xl ring-1 ring-doshi-200 transition duration-150 group-hover:visible group-hover:scale-100 group-hover:opacity-100 group-focus:visible group-focus:scale-100 group-focus:opacity-100 print:hidden`} />
    </span>
  );
}
