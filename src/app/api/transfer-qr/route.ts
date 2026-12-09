import { imageHeaders } from "@/lib/security";
import { getTransferQr } from "@/lib/transfer";

export const dynamic = "force-dynamic";

/** Imagen del QR de la tienda para recibir transferencias. */
export async function GET() {
  const qr = await getTransferQr();
  if (!qr) return new Response("No hay QR", { status: 404 });
  return new Response(new Uint8Array(qr.data), { headers: { ...imageHeaders(qr.mime), "Cache-Control": "public, max-age=300" } });
}
