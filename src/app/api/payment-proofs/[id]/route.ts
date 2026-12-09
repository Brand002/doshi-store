import { eq } from "drizzle-orm";
import { db, orders, paymentProofs } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { imageHeaders } from "@/lib/security";

export const dynamic = "force-dynamic";

/** Comprobante de transferencia: solo lo ven el dueño del pedido y los administradores. */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return new Response("No autorizado", { status: 401 });
  const [p] = await db.select({ data: paymentProofs.data, mime: paymentProofs.mime, userId: orders.userId })
    .from(paymentProofs).innerJoin(orders, eq(orders.id, paymentProofs.orderId)).where(eq(paymentProofs.id, params.id));
  if (!p || (p.userId !== user.id && user.role !== "ADMIN")) return new Response("No encontrado", { status: 404 });
  const headers = p.mime === "application/pdf"
    ? { "Content-Type": "application/pdf", "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" }
    : imageHeaders(p.mime);
  return new Response(new Uint8Array(p.data), { headers: { ...headers, "Cache-Control": "private, no-store" } });
}
