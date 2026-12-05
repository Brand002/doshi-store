import "server-only";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";

/**
 * IP real del visitante. Cada plataforma la entrega en una cabecera que el visitante no puede falsificar:
 * Render → true-client-ip · Cloudflare → cf-connecting-ip · Vercel → x-real-ip.
 * Se configura con TRUSTED_IP_HEADER (por defecto x-real-ip, como en Vercel).
 */
export function clientIp(req?: Request): string {
  const h = req ? req.headers : headers();
  const trusted = (process.env.TRUSTED_IP_HEADER || "x-real-ip").toLowerCase();
  const ip = h.get(trusted) || h.get("cf-connecting-ip") || (h.get("x-forwarded-for") ?? "").split(",")[0] || "local";
  return ip.trim().slice(0, 64);
}

/**
 * Límite de intentos guardado en la base de datos (funciona aunque Vercel use varias instancias).
 * Suma 1 a la clave y dice si ya pasó el máximo dentro de la ventana de tiempo.
 */
export async function rateLimit(key: string, max: number, windowSec: number): Promise<{ limited: boolean; retryAfter: number }> {
  try {
    const rows = await db.execute(sql`
      INSERT INTO "rate_limits" ("key", "count", "reset_at") VALUES (${key}, 1, now() + make_interval(secs => ${windowSec}))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "rate_limits"."reset_at" < now() THEN 1 ELSE "rate_limits"."count" + 1 END,
        "reset_at" = CASE WHEN "rate_limits"."reset_at" < now() THEN now() + make_interval(secs => ${windowSec}) ELSE "rate_limits"."reset_at" END
      RETURNING "count", EXTRACT(EPOCH FROM ("reset_at" - now()))::int AS "retry"`);
    const r = (rows as unknown as { rows?: { count: number; retry: number }[] }).rows?.[0] ?? (rows as unknown as { count: number; retry: number }[])[0];
    // Limpieza ocasional de claves vencidas
    if (Math.random() < 0.02) await db.execute(sql`DELETE FROM "rate_limits" WHERE "reset_at" < now() - interval '1 day'`).catch(() => {});
    return { limited: Number(r?.count ?? 0) > max, retryAfter: Math.max(1, Number(r?.retry ?? windowSec)) };
  } catch (e) {
    console.error("[rateLimit]", e);
    return { limited: false, retryAfter: 0 }; // si falla la base de datos no se bloquea a nadie
  }
}

export async function resetRateLimit(key: string) {
  await db.execute(sql`DELETE FROM "rate_limits" WHERE "key" = ${key}`).catch(() => {});
}

export const waitText = (sec: number) => (sec >= 90 ? `${Math.ceil(sec / 60)} minutos` : `${sec} segundos`);

/* ───────── Imágenes subidas ───────── */
export const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

/** Revisa los primeros bytes del archivo: solo se aceptan JPG, PNG, WEBP o GIF reales (nunca SVG ni HTML disfrazados) */
export function sniffImage(buf: Buffer): (typeof IMAGE_MIMES)[number] | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf.toString("ascii", 1, 4) === "PNG") return "image/png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buf.toString("ascii", 0, 3) === "GIF") return "image/gif";
  return null;
}

/** Cabeceras para servir imágenes guardadas: el navegador nunca las interpreta como página ni ejecuta nada */
export function imageHeaders(mime: string | null | undefined): HeadersInit {
  const safe = (IMAGE_MIMES as readonly string[]).includes(mime ?? "") ? mime! : "application/octet-stream";
  return {
    "Content-Type": safe,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": "public, max-age=31536000, immutable",
  };
}
