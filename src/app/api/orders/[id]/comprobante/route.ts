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

  // Logo del comprobante según Panel → Apariencia (versión del modo claro: el papel es blanco)
  const { imageForPlace, getBrandState } = await import("@/lib/brand");
  const custom = await imageForPlace("pdf", "light").catch(() => null);
  const size = (await getBrandState()).appearance.places.pdf.size;
  const fmt = custom?.mime === "image/png" ? "PNG" : custom?.mime === "image/jpeg" ? "JPEG" : null; // jsPDF solo dibuja PNG y JPG
  const pdf = buildInvoicePdf(inv, custom && fmt ? { dataUrl: `data:${custom.mime};base64,${custom.data.toString("base64")}`, fmt, w: custom.w, h: custom.h, size } : { size });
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
