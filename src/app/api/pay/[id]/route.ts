import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { newReference } from "@/lib/orders";
import { applyTransaction, isDemoPayments, wompiApi, wompiPublicKey } from "@/lib/wompi";
import { createTransaction, getAcceptance, getPseBanks, getTransaction, isSandbox } from "@/lib/wompi-api";

export const dynamic = "force-dynamic";

async function myOrder(id: string) {
  const user = await getCurrentUser();
  if (!user) return { error: NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 }) };
  const order = await db.query.orders.findFirst({ where: and(eq(orders.id, id), eq(orders.userId, user.id)) });
  if (!order) return { error: NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 }) };
  return { order };
}

/** GET → datos para la pantalla de pago (términos de Wompi, bancos PSE, llave pública) */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const r = await myOrder(params.id);
  if (r.error) return r.error;
  if (isDemoPayments() || !wompiPublicKey()) return NextResponse.json({ error: "Wompi no está configurado" }, { status: 503 });
  try {
    const [acc, banks] = await Promise.all([getAcceptance(), getPseBanks()]);
    return NextResponse.json({
      publicKey: wompiPublicKey(), api: wompiApi(), sandbox: isSandbox(),
      termsUrl: acc.termsUrl, personalDataUrl: acc.personalDataUrl, banks,
    });
  } catch (e) {
    return NextResponse.json({ error: `No se pudo conectar con Wompi. ${(e as Error).message}` }, { status: 502 });
  }
}

const body = z.object({
  method: z.enum(["CARD", "NEQUI", "PSE"]),
  accept: z.literal(true),
  cardToken: z.string().max(200).optional(),
  installments: z.coerce.number().int().min(1).max(36).optional(),
  phone: z.string().regex(/^3\d{9}$/, "El celular de Nequi debe tener 10 dígitos y empezar por 3").optional(),
  pse: z.object({
    userType: z.union([z.literal(0), z.literal(1)]),
    docType: z.enum(["CC", "CE", "NIT", "PP", "TI", "DNI", "RG", "OTHER"]),
    doc: z.string().trim().regex(/^[0-9A-Za-z-]{4,20}$/, "Documento inválido"),
    bank: z.string().min(1, "Elige tu banco"),
  }).optional(),
});

/** POST → crea la transacción en Wompi para este pedido */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const r = await myOrder(params.id);
  if (r.error) return r.error;
  let order = r.order;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message === "Invalid literal value, expected true" ? "Debes aceptar el reglamento y la autorización de datos de Wompi" : parsed.error.issues[0].message }, { status: 400 });
  const p = parsed.data;

  if (order.status !== "PENDING_PAYMENT" && order.status !== "CANCELLED") return NextResponse.json({ error: "Este pedido ya fue pagado" }, { status: 409 });

  // Si ya hubo un intento: si sigue en proceso no se permite otro; si falló, se usa una referencia nueva (Wompi exige referencias únicas)
  if (order.wompiTransactionId) {
    const prev = await getTransaction(order.wompiTransactionId);
    if (prev?.status === "PENDING") return NextResponse.json({ error: "Ya tienes un pago en proceso para este pedido. Espera unos minutos.", transactionId: prev.id }, { status: 409 });
    if (prev?.status === "APPROVED") {
      await applyTransaction({ id: prev.id, reference: prev.reference, status: "APPROVED", amount_in_cents: prev.amount_in_cents, currency: prev.currency, payment_method_type: prev.method ?? undefined });
      return NextResponse.json({ error: "Este pedido ya fue pagado", transactionId: prev.id }, { status: 409 });
    }
    [order] = await db.update(orders).set({ reference: newReference(), status: "PENDING_PAYMENT", paymentStatus: null, wompiTransactionId: null }).where(eq(orders.id, order.id)).returning();
  } else if (order.status === "CANCELLED") {
    [order] = await db.update(orders).set({ status: "PENDING_PAYMENT", paymentStatus: null }).where(eq(orders.id, order.id)).returning();
  }

  let method;
  if (p.method === "CARD") {
    if (!p.cardToken) return NextResponse.json({ error: "Faltan los datos de la tarjeta" }, { status: 400 });
    method = { type: "CARD" as const, token: p.cardToken, installments: p.installments ?? 1 };
  } else if (p.method === "NEQUI") {
    if (!p.phone) return NextResponse.json({ error: "Escribe tu celular de Nequi" }, { status: 400 });
    method = { type: "NEQUI" as const, phone: p.phone };
  } else {
    if (!p.pse) return NextResponse.json({ error: "Completa los datos de PSE" }, { status: 400 });
    method = { type: "PSE" as const, ...p.pse };
  }

  try {
    const tx = await createTransaction(order, method);
    await db.update(orders).set({ wompiTransactionId: tx.id, paymentStatus: tx.status, paymentMethod: p.method }).where(eq(orders.id, order.id));
    return NextResponse.json({ transactionId: tx.id, status: tx.status });
  } catch (e) {
    return NextResponse.json({ error: `Wompi rechazó la solicitud: ${(e as Error).message}` }, { status: 502 });
  }
}
