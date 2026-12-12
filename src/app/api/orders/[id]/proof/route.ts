import { readUpload } from "@/lib/upload-server";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/security";
import { MAX_PROOF_BYTES, sniffProof, submitProof } from "@/lib/transfer";

export const dynamic = "force-dynamic";

/** POST /api/orders/:id/proof (archivo "file") → el cliente sube el comprobante de su transferencia. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
  if ((await rateLimit(`proof:${clientIp(req)}`, 12, 3600)).limited) return NextResponse.json({ error: "Demasiados archivos. Intenta más tarde." }, { status: 429 });
  const o = await db.query.orders.findFirst({ where: eq(orders.id, params.id), columns: { id: true, userId: true } });
  if (!o || o.userId !== user.id) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  const fd = await req.formData().catch(() => null);
  const f = fd?.get("file");
  const up = await readUpload(f ?? null); // llega como texto base64 (ver lib/upload-client.ts) o como archivo
  if (!up) return NextResponse.json({ error: "Adjunta la foto o el PDF del comprobante" }, { status: 400 });
  if (up.size > MAX_PROOF_BYTES) return NextResponse.json({ error: "El archivo es muy pesado (máximo 10 MB)" }, { status: 400 });
  const data = up.data;
  const mime = sniffProof(data);
  if (!mime) return NextResponse.json({ error: "Solo se aceptan fotos (JPG, PNG, WEBP) o PDF" }, { status: 400 });
  try {
    await submitProof(o.id, { mime, data }, "web");
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
