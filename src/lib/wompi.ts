import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, orders, orderItems, products } from "@/db";
import { orderReferenceOf, paymentReference } from "@/lib/orders";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Llave pública de Wompi (se lee en el servidor). Vercel no deja guardar como "secreto" una variable NEXT_PUBLIC_, por eso se usa WOMPI_PUBLIC_KEY. */
export const wompiPublicKey = () => (process.env["WOMPI_PUBLIC_KEY"] || process.env["NEXT_PUBLIC_WOMPI_PUBLIC_KEY"] || "").trim();

/**
 * Ambiente de Wompi según la llave pública: pub_test_… = pruebas (sandbox, no cobra), pub_prod_… = producción (cobros reales).
 * Así no hay que configurar el ambiente aparte y nunca se mezclan llaves de prueba con la API real.
 */
export function wompiEnv(): "sandbox" | "production" {
  const key = wompiPublicKey();
  if (key.startsWith("pub_prod_")) return "production";
  if (key.startsWith("pub_test_")) return "sandbox";
  return process.env.WOMPI_ENV === "production" ? "production" : "sandbox";
}
export const wompiApi = () => (wompiEnv() === "production" ? "https://production.wompi.co/v1" : "https://sandbox.wompi.co/v1");
export const isWompiSandbox = () => {
  const key = wompiPublicKey();
  return !isDemoPayments() && Boolean(key) && !key.includes("XXXX") && wompiEnv() === "sandbox";
};

export const WOMPI_CHECKOUT_URL = "https://checkout.wompi.co/p/";

/** Firma de integridad: SHA256(referencia + montoEnCentavos + moneda + secretoIntegridad) */
export function integritySignature(reference: string, amountInCents: number, currency = "COP") {
  return sha256(`${reference}${amountInCents}${currency}${(process.env.WOMPI_INTEGRITY_SECRET || "").trim()}`);
}

/**
 * Modo de pagos DEMO: si no hay llaves de Wompi configuradas, el checkout abre una pasarela
 * simulada local (/pago-demo) para probar todo el flujo. Nunca se activa en producción
 * salvo que se fuerce con DEMO_PAYMENTS="true" (no recomendado).
 */
export function isDemoPayments() {
  const key = wompiPublicKey();
  const noKeys = !key || key.includes("XXXX");
  if (!noKeys) return false;
  return process.env.NODE_ENV !== "production" || process.env.DEMO_PAYMENTS === "true";
}

/** URL del Web Checkout de Wompi (el cliente elige PSE, tarjeta Visa/Mastercard, Nequi, etc.) */
export function buildCheckoutUrl(o: {
  id?: string;
  reference: string;
  total: number;
  shipEmail: string;
  shipName: string;
  shipPhone: string;
  shipDocument: string;
  shipAddress: string;
  shipCity: string;
  shipDepartment: string;
  shipCountry: string;
}) {
  const amountInCents = o.total * 100;
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const ref = paymentReference(o.reference); // referencia única para este intento de pago
  if (isDemoPayments()) return `/pago-demo?ref=${encodeURIComponent(o.reference)}`;
  // Por defecto se usa la pantalla de pago de Wompi. Con WOMPI_CUSTOM_CHECKOUT=true se usa el pago propio (/pagar: solo Tarjeta, Nequi y PSE).
  if (o.id && process.env.WOMPI_CUSTOM_CHECKOUT === "true") return `/pagar/${o.id}`;
  const [docType, ...docRest] = o.shipDocument.split(" ");
  const params = new URLSearchParams({
    "public-key": wompiPublicKey(),
    currency: "COP",
    "amount-in-cents": String(amountInCents),
    reference: ref,
    "signature:integrity": integritySignature(ref, amountInCents),
    "redirect-url": `${site}/pedido/resultado`,
    "customer-data:email": o.shipEmail,
    "customer-data:full-name": o.shipName,
    "customer-data:phone-number": o.shipPhone.replace(/\D/g, "").slice(-10),
    "customer-data:legal-id": docRest.join("") || docType,
    "customer-data:legal-id-type": docRest.length ? docType : "CC",
    "shipping-address:address-line-1": o.shipAddress,
    "shipping-address:city": o.shipCity,
    "shipping-address:region": o.shipDepartment,
    "shipping-address:country": countryCode(o.shipCountry),
    "shipping-address:phone-number": o.shipPhone.replace(/\D/g, "").slice(-10),
  });
  return `${WOMPI_CHECKOUT_URL}?${params.toString()}`;
}

function countryCode(c: string) {
  const map: Record<string, string> = { colombia: "CO", "estados unidos": "US", usa: "US", mexico: "MX", "méxico": "MX", españa: "ES", ecuador: "EC", peru: "PE", "perú": "PE", chile: "CL", argentina: "AR", venezuela: "VE", panama: "PA", "panamá": "PA" };
  return map[c.trim().toLowerCase()] || (c.length === 2 ? c.toUpperCase() : "CO");
}

/**
 * Verifica la firma de un evento de Wompi.
 * checksum = SHA256(valores de signature.properties concatenados + timestamp + secretoEventos)
 */
export function verifyEventSignature(event: {
  data: Record<string, unknown>;
  signature: { properties: string[]; checksum: string };
  timestamp: number;
}) {
  const secret = (process.env.WOMPI_EVENTS_SECRET || "").trim();
  // Sin secreto configurado nunca se acepta un evento (si no, cualquiera podría falsificar pagos)
  if (!secret || secret.includes("XXXX")) return false;
  if (!Array.isArray(event.signature?.properties) || typeof event.signature?.checksum !== "string") return false;
  const values = event.signature.properties
    .map((path) => path.split(".").reduce<unknown>((acc, k) => (acc as Record<string, unknown>)?.[k], event.data))
    .join("");
  const expected = Buffer.from(sha256(`${values}${event.timestamp}${secret}`).toUpperCase());
  const got = Buffer.from(String(event.signature.checksum).toUpperCase());
  // Comparación de tiempo constante (no revela cuántos caracteres coinciden)
  return expected.length === got.length && timingSafeEqual(expected, got);
}

export type WompiTransaction = {
  id: string;
  reference: string;
  status: "APPROVED" | "DECLINED" | "VOIDED" | "ERROR" | "PENDING";
  amount_in_cents: number;
  currency: string;
  payment_method_type?: string;
};

export async function fetchTransaction(id: string): Promise<WompiTransaction | null> {
  try {
    const res = await fetch(`${wompiApi()}/transactions/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data as WompiTransaction;
  } catch {
    return null;
  }
}

/**
 * Aplica el resultado de una transacción al pedido. Es idempotente:
 * puede llamarse desde el webhook y desde la página de retorno sin duplicar nada.
 */
export async function applyTransaction(tx: WompiTransaction) {
  const before = await db.query.orders.findFirst({ where: eq(orders.reference, orderReferenceOf(tx.reference)) });
  const result = await applyTransactionInner(tx);
  // Aviso al celular de los administradores la primera vez que el pedido queda pagado
  if (tx.status === "APPROVED" && before && !before.stockDiscounted && result?.status === "PAID") {
    if (result.couponCode) { const { countCouponUse } = await import("@/lib/coupons"); await countCouponUse(result.couponCode).catch(() => {}); }
    const { notifyAdmins } = await import("@/lib/push");
    await notifyAdmins({
      title: "🛒 Nuevo pedido pagado",
      body: `${result.reference} · ${result.shipName} · $${result.total.toLocaleString("es-CO")}`,
      url: `/admin/pedidos/${result.id}`,
      tag: `order-${result.id}`,
    });
  }
  // Comprobante de compra: se crea y se envía al cliente por el chat (una sola vez, aunque esto se llame varias veces)
  if (tx.status === "APPROVED" && result?.id) {
    const { issueAndSendInvoice } = await import("@/lib/invoices");
    await issueAndSendInvoice(result.id).catch((e) => console.error("[comprobante]", e));
  }
  return result;
}

async function applyTransactionInner(tx: WompiTransaction) {
  const order = await db.query.orders.findFirst({ where: eq(orders.reference, orderReferenceOf(tx.reference)) });
  if (!order) return null;

  // Seguridad: el monto pagado debe coincidir con el total del pedido
  if (tx.status === "APPROVED" && (tx.amount_in_cents !== order.total * 100 || tx.currency !== "COP")) {
    await db.update(orders).set({ paymentStatus: "AMOUNT_MISMATCH", wompiTransactionId: tx.id })
      .where(eq(orders.id, order.id));
    return order;
  }

  return db.transaction(async (trx) => {
    const base = {
      wompiTransactionId: tx.id,
      paymentStatus: tx.status,
      paymentMethod: tx.payment_method_type ?? order.paymentMethod,
    };

    if (tx.status === "APPROVED") {
      // Solo pasa a PAID si aún estaba pendiente (o cancelado por un intento fallido previo)
      const [updated] = await trx.update(orders)
        .set({ ...base, status: sql`CASE WHEN ${orders.status} IN ('PENDING_PAYMENT','CANCELLED') THEN 'PAID'::order_status ELSE ${orders.status} END`, paidAt: order.paidAt ?? new Date(), stockDiscounted: true })
        .where(eq(orders.id, order.id))
        .returning();
      // Descontar inventario una sola vez
      if (!order.stockDiscounted) {
        const items = await trx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
        for (const it of items) {
          if (!it.productId) continue;
          await trx.update(products)
            .set({ stock: sql`GREATEST(${products.stock} - ${it.quantity}, 0)` })
            .where(eq(products.id, it.productId));
        }
      }
      return updated;
    }

    if (tx.status === "DECLINED" || tx.status === "VOIDED" || tx.status === "ERROR") {
      const [updated] = await trx.update(orders)
        .set({ ...base, status: "CANCELLED" })
        .where(and(eq(orders.id, order.id), eq(orders.status, "PENDING_PAYMENT")))
        .returning();
      return updated ?? order;
    }

    const [updated] = await trx.update(orders).set(base).where(eq(orders.id, order.id)).returning();
    return updated;
  });
}

/** Estado de la configuración de pagos para el panel (nunca devuelve los secretos, solo su prefijo). */
export async function wompiStatus() {
  const pub = wompiPublicKey();
  const integ = (process.env.WOMPI_INTEGRITY_SECRET || "").trim();
  const events = (process.env.WOMPI_EVENTS_SECRET || "").trim();
  const env = wompiEnv();
  const want = env === "production" ? "prod" : "test";
  const prefix = (v: string) => (v ? v.split("_").slice(0, 2).join("_") + "_…" : null);
  const real = (v: string) => Boolean(v) && !v.includes("XXXX");
  let merchant: { name?: string; methods?: string[]; error?: string } | null = null;
  if (real(pub)) {
    try {
      const r = await fetch(`${wompiApi()}/merchants/${encodeURIComponent(pub)}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      const j = await r.json().catch(() => null);
      merchant = r.ok
        ? { name: j?.data?.name ?? j?.data?.legal_name, methods: j?.data?.accepted_payment_methods ?? [] }
        : { error: `Wompi respondió ${r.status}: la llave pública no es válida para ${env === "production" ? "producción" : "pruebas"}` };
    } catch {
      merchant = { error: "No se pudo conectar con Wompi" };
    }
  }
  return {
    demo: isDemoPayments(),
    demoForced: process.env.DEMO_PAYMENTS === "true",
    env,
    publicKey: { set: real(pub), prefix: prefix(pub), ok: real(pub) && pub.startsWith(`pub_${want}_`) },
    integrity: { set: real(integ), prefix: prefix(integ), ok: real(integ) && integ.startsWith(`${want}_integrity_`) },
    events: { set: real(events), prefix: prefix(events), ok: real(events) && events.startsWith(`${want}_events_`) },
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "",
    merchant,
  };
}
