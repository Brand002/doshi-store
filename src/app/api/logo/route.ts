import { getBrandLogo } from "@/lib/brand";
import { imageHeaders } from "@/lib/security";

export const dynamic = "force-dynamic";

/** Logo subido por el admin (?t=dark para el del modo oscuro). Con ?v= igual a la versión actual se guarda en caché un año. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const logo = await getBrandLogo(sp.get("t") === "dark" ? "dark" : "light");
  if (!logo) return new Response("Sin logo", { status: 404 });
  return new Response(new Uint8Array(logo.data), {
    headers: { ...imageHeaders(logo.mime), "Cache-Control": sp.get("v") === logo.v ? "public, max-age=31536000, immutable" : "no-cache" },
  });
}
