import { eq } from "drizzle-orm";
import { imageHeaders } from "@/lib/security";
import { db, productImages } from "@/db";
import { cachedBytes } from "@/lib/byte-cache";

/** Foto de la galería de un producto. El id cambia si la foto se reemplaza, por eso se puede guardar en caché para siempre. */
export async function GET(_: Request, { params }: { params: { imageId: string } }) {
  const img = await cachedBytes(`gal:${params.imageId}`, async () => {
    const [r] = await db.select({ data: productImages.data, mime: productImages.mime }).from(productImages).where(eq(productImages.id, params.imageId));
    return r ? { data: new Uint8Array(r.data), mime: r.mime } : null;
  });
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(img.data, { headers: imageHeaders(img.mime) });
}
