import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { requireUser } from "@/lib/auth";
import { WaitingPayment } from "./waiting";

export const dynamic = "force-dynamic";
export const metadata = { title: "Esperando el pago" };

// La tienda queda en esta pestaña mientras el cliente paga en la pestaña de Wompi
export default async function WaitingPage({ searchParams }: { searchParams: { id?: string } }) {
  const user = await requireUser("/cuenta");
  if (!searchParams.id) notFound();
  const o = await db.query.orders.findFirst({ where: and(eq(orders.id, searchParams.id), eq(orders.userId, user.id)) });
  if (!o) notFound();
  return <WaitingPayment orderId={o.id} reference={o.reference} total={o.total} initialStatus={o.status} />;
}
