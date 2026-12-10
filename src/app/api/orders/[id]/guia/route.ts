import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Solo se descargan etiquetas de los servidores de Envíoclick (la URL viene de su API)
const ALLOWED = /^https:\/\/([a-z0-9-]+\.)*(amazonaws\.com|envioclickpro\.com\.co|envioclick\.com)\//i;

/** GET /api/orders/:id/guia → PDF de la guía de envío (solo el dueño del pedido o un administrador). ?descargar=1 la descarga. */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const url = new URL(req.url);
  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    const origin = host ? `${req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "")}://${host}` : url.origin;
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(url.pathname + url.search)}`, origin));
  }
  const [o] = await db.select({ userId: orders.userId, label: orders.ecLabelUrl, tracker: orders.ecTracker, reference: orders.reference }).from(orders).where(eq(orders.id, params.id));
  if (!o || (o.userId !== user.id && user.role !== "ADMIN")) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (!o.label || !ALLOWED.test(o.label)) return NextResponse.json({ error: "Este pedido todavía no tiene guía de envío." }, { status: 404 });

  const res = await fetch(o.label, { signal: AbortSignal.timeout(20000), cache: "no-store" }).catch(() => null);
  if (!res?.ok) return NextResponse.json({ error: "No se pudo obtener la guía. Intenta de nuevo en un momento." }, { status: 502 });
  const pdf = new Uint8Array(await res.arrayBuffer());
  const name = `Guia-${o.tracker || o.reference}.pdf`.replace(/[^\w.-]/g, "_");
  return new NextResponse(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${url.searchParams.has("descargar") ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
