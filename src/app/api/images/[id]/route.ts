import { eq } from "drizzle-orm";
import { db, products } from "@/db";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const [p] = await db.select({ data: products.imageData, mime: products.imageMime }).from(products).where(eq(products.id, params.id));
  if (!p?.data || !p.mime) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.data), {
    headers: { "Content-Type": p.mime, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
