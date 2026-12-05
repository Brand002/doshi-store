import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { ensureInvoice } from "@/lib/invoices";
import { buildInvoicePdf } from "@/lib/invoice-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/orders/:id/comprobante → PDF del comprobante (solo el dueño del pedido o un administrador). ?descargar=1 lo descarga. */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const url = new URL(req.url);
  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    // Detrás del proxy de Render req.url trae el host interno: se usa el dominio público
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    const origin = host ? `${req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "")}://${host}` : url.origin;
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(url.pathname + url.search)}`, origin));
  }
  const o = await db.query.orders.findFirst({ where: eq(orders.id, params.id), columns: { id: true, userId: true } });
  if (!o || (o.userId !== user.id && user.role !== "ADMIN")) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const inv = await ensureInvoice(o.id);
  if (!inv) return NextResponse.json({ error: "Este pedido aún no está pagado: el comprobante se genera cuando se aprueba el pago." }, { status: 409 });

  const pdf = buildInvoicePdf(inv);
  const name = `Comprobante-${inv.number}.pdf`;
  return new NextResponse(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${url.searchParams.has("descargar") ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
