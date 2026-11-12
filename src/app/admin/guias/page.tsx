import { desc, eq, inArray } from "drizzle-orm";
import { db, orderItems, orders, shipments } from "@/db";
import { contentByCategory, getSender, guideDraftFromOrder, legacyContent } from "@/lib/shipments";
import { emptyPackage, emptyParty, type GuideForm } from "@/lib/guides";
import { GuidesManager, type GuideRow } from "./guides-manager";

export const metadata = { title: "Guías de envío" };

export default async function GuidesPage({ searchParams }: { searchParams: { pedido?: string; guia?: string; imprimir?: string } }) {
  const [rows, sender] = await Promise.all([
    db.select({ s: shipments, orderRef: orders.reference }).from(shipments)
      .leftJoin(orders, eq(shipments.orderId, orders.id))
      .orderBy(desc(shipments.createdAt)).limit(1000),
    getSender(),
  ]);

  // Guías creadas con el formato anterior (nombre completo de cada producto): se pasan a cantidades por categoría.
  // Solo se cambian si el contenido sigue exactamente como se generó (no se tocan los que el admin editó a mano).
  const linked = rows.filter((r) => r.s.orderId);
  if (linked.length) {
    const items = await db.select().from(orderItems).where(inArray(orderItems.orderId, linked.map((r) => r.s.orderId!)));
    for (const r of linked) {
      const its = items.filter((i) => i.orderId === r.s.orderId);
      if (!its.length || r.s.pkg?.contenido !== legacyContent(its)) continue;
      const contenido = await contentByCategory(its);
      r.s.pkg = { ...r.s.pkg, contenido };
      await db.update(shipments).set({ pkg: r.s.pkg }).where(eq(shipments.id, r.s.id));
    }
  }

  const history: GuideRow[] = rows.map(({ s, orderRef }) => ({
    id: s.id, tracking: s.tracking, status: s.status, createdAt: s.createdAt.toISOString(), orderId: s.orderId, orderRef,
    autoCreated: s.autoCreated,
    form: {
      id: s.id, tracking: s.tracking, orderId: s.orderId, orderRef, carrier: s.carrier, service: s.service, payment: s.payment,
      codAmount: s.codAmount ? String(s.codAmount) : "", notes: s.notes ?? "",
      sender: { ...emptyParty(), ...s.sender }, recipient: { ...emptyParty(), ...s.recipient }, pkg: { ...emptyPackage(), ...s.pkg },
    },
  }));

  // Guía nueva a partir de un pedido (?pedido=<id>)
  let initial: GuideForm | null = null;
  let note: string | null = null;
  if (searchParams.pedido) {
    const existing = history.find((h) => h.orderId === searchParams.pedido);
    if (existing) {
      initial = existing.form;
      note = `Este pedido ya tiene la guía ${existing.tracking}.`;
    } else {
      const draft = await guideDraftFromOrder(searchParams.pedido);
      if (draft) initial = {
        orderId: draft.order.id, orderRef: draft.order.reference, carrier: draft.order.carrier || "Servientrega", service: "ESTÁNDAR",
        payment: "contado", codAmount: "", notes: draft.notes, sender, recipient: draft.recipient, pkg: draft.pkg,
      };
    }
  } else if (searchParams.guia) {
    initial = history.find((h) => h.id === searchParams.guia)?.form ?? null;
  }

  return <GuidesManager history={history} sender={sender} initial={initial} initialNote={note} autoPrint={searchParams.imprimir === "1" && !!searchParams.guia} />;
}
