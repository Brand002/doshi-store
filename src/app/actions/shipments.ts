"use server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, orders, shipments, GUIDE_STATUSES } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { luhn, validateGuide, type GuideForm } from "@/lib/guides";
import { ensureShipmentForOrder, setSender, uniqueTracking } from "@/lib/shipments";

const str = z.string().trim().max(300).default("");
const party = z.object({ nombre: str, doc: str, tel: str, email: str.optional(), dir: str, barrio: str.optional(), ciudad: str, depto: str, pais: str, cp: str });
const pkg = z.object({ peso: str, largo: str, ancho: str, alto: str, piezas: str, contenido: str, valor: str, moneda: str });
const guideSchema = z.object({
  id: z.string().optional(),
  tracking: z.string().optional(),
  orderId: z.string().nullable().optional(),
  carrier: str, service: str,
  payment: z.enum(["contado", "contraentrega"]),
  codAmount: z.string().default(""),
  notes: z.string().max(500).default(""),
  sender: party, recipient: party, pkg,
});

export type SaveResult = { ok: true; tracking: string; id: string } | { ok: false; error: string };

function refresh() {
  revalidatePath("/admin", "layout");
  revalidatePath("/cuenta", "layout");
}

/** Crea o actualiza una guía. Si está ligada a un pedido, copia la transportadora y el número de guía al pedido. */
export async function saveGuideAction(input: GuideForm): Promise<SaveResult> {
  await requireAdmin();
  const parsed = guideSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos: " + parsed.error.issues[0].message };
  const g = parsed.data;
  const err = validateGuide({ ...g, codAmount: g.codAmount, orderId: g.orderId ?? null } as GuideForm);
  if (err) return { ok: false, error: err };

  const values = {
    carrier: g.carrier, service: g.service, payment: g.payment,
    codAmount: g.payment === "contraentrega" ? Math.round(+g.codAmount) : null,
    notes: g.notes || null, sender: g.sender, recipient: g.recipient, pkg: g.pkg,
  };

  let row;
  if (g.id) {
    [row] = await db.update(shipments).set(values).where(eq(shipments.id, g.id)).returning();
    if (!row) return { ok: false, error: "La guía ya no existe." };
  } else {
    if (g.orderId) {
      const [dup] = await db.select({ tracking: shipments.tracking }).from(shipments).where(eq(shipments.orderId, g.orderId));
      if (dup) return { ok: false, error: `Ese pedido ya tiene la guía ${dup.tracking}.` };
    }
    // Se respeta el número que ya se ve en la vista previa si es válido y no está usado
    let tracking = g.tracking && /^PK\d{12}$/.test(g.tracking) && luhn(g.tracking.slice(2, 13)) === +g.tracking.slice(13) ? g.tracking : "";
    if (tracking) {
      const [used] = await db.select({ id: shipments.id }).from(shipments).where(eq(shipments.tracking, tracking));
      if (used) tracking = "";
    }
    [row] = await db.insert(shipments).values({ ...values, tracking: tracking || (await uniqueTracking()), orderId: g.orderId || null }).returning();
  }
  if (row.orderId) await db.update(orders).set({ trackingNumber: row.tracking, carrier: row.carrier }).where(eq(orders.id, row.orderId));
  refresh();
  return { ok: true, tracking: row.tracking, id: row.id };
}

/** Cambia el estado de la guía y, si tiene pedido, lo mueve también (Despachada/En tránsito → Enviado, Entregada → Entregado). */
export async function setGuideStatusAction(id: string, status: string) {
  await requireAdmin();
  const st = z.enum(GUIDE_STATUSES).parse(status);
  const [row] = await db.update(shipments).set({ status: st }).where(eq(shipments.id, id)).returning();
  if (row?.orderId) {
    if (st === "Despachada" || st === "En tránsito")
      await db.update(orders).set({ status: "SHIPPED" }).where(and(eq(orders.id, row.orderId), inArray(orders.status, ["PAID", "PREPARING"])));
    if (st === "Entregada")
      await db.update(orders).set({ status: "DELIVERED" }).where(and(eq(orders.id, row.orderId), inArray(orders.status, ["PAID", "PREPARING", "SHIPPED"])));
  }
  refresh();
}

export async function deleteGuideAction(id: string) {
  await requireAdmin();
  const [row] = await db.delete(shipments).where(eq(shipments.id, id)).returning();
  if (row?.orderId) {
    await db.update(orders).set({ trackingNumber: null }).where(and(eq(orders.id, row.orderId), eq(orders.trackingNumber, row.tracking)));
  }
  refresh();
}

export async function saveSenderAction(sender: GuideForm["sender"]) {
  await requireAdmin();
  const s = party.parse(sender);
  if (!s.nombre || !s.ciudad) return { ok: false as const, error: "El remitente necesita nombre y ciudad." };
  await setSender(s);
  return { ok: true as const };
}

/** Botón "Generar guía" del detalle del pedido */
export async function generateGuideForOrderAction(fd: FormData) {
  await requireAdmin();
  const orderId = String(fd.get("orderId"));
  await ensureShipmentForOrder(orderId);
  const [s] = await db.select({ id: shipments.id }).from(shipments).where(eq(shipments.orderId, orderId));
  refresh();
  redirect(s ? `/admin/guias?guia=${s.id}` : "/admin/guias");
}
