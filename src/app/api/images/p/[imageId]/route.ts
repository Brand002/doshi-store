import { eq } from "drizzle-orm";
import { db, productImages } from "@/db";

/** Foto de la galería de un producto. El id cambia si la foto se reemplaza, por eso se puede guardar en caché para siempre. */
export async function GET(_: Request, { params }: { params: { imageId: string } }) {
  const [img] = await db.select({ data: productImages.data, mime: productImages.mime }).from(productImages).where(eq(productImages.id, params.imageId));
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.data), { headers: { "Content-Type": img.mime, "Cache-Control": "public, max-age=31536000, immutable" } });
}
