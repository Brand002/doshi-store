import { getBrandImage } from "@/lib/brand";
import { imageHeaders } from "@/lib/security";

export const dynamic = "force-dynamic";

/** Imágenes de la marca: ?s=main|icon (logo principal o ícono) &t=light|dark. Con ?v= vigente se guardan en caché un año. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const img = await getBrandImage(sp.get("s") === "icon" ? "icon" : "main", sp.get("t") === "dark" ? "dark" : "light");
  if (!img) return new Response("Sin logo", { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: { ...imageHeaders(img.mime), "Cache-Control": sp.get("v") === img.v ? "public, max-age=31536000, immutable" : "no-cache" },
  });
}
