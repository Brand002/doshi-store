import { eq } from "drizzle-orm";
import { imageHeaders } from "@/lib/security";
import { db, products } from "@/db";
import { cachedBytes } from "@/lib/byte-cache";

/** Foto principal antigua de un producto (se borra de la caché al guardar cambios en el admin) */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const img = await cachedBytes(`main:${params.id}`, async () => {
    const [p] = await db.select({ data: products.imageData, mime: products.imageMime }).from(products).where(eq(products.id, params.id));
    return p?.data && p.mime ? { data: new Uint8Array(p.data), mime: p.mime } : null;
  });
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(img.data, { headers: imageHeaders(img.mime) });
}
