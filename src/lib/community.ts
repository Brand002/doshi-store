import "server-only";
import { createHash } from "node:crypto";
import { lt } from "drizzle-orm";
import { db, communityMessages } from "@/db";

export const COMMUNITY_MAX = 300; // caracteres por mensaje

/** Lunes 00:00 de esta semana en hora de Colombia (el chat se vacía cada lunes) */
export function weekStart(now = new Date()) {
  const bog = new Date(now.toLocaleString("en-US", { timeZone: "America/Bogota" }));
  const diff = (bog.getDay() + 6) % 7; // días desde el lunes
  const y = bog.getFullYear(), m = bog.getMonth(), d = bog.getDate() - diff;
  return new Date(Date.UTC(y, m, d, 5, 0, 0)); // 00:00 en Bogotá = 05:00 UTC
}

/** Borra los mensajes de semanas anteriores */
export async function weeklyWipe() {
  await db.delete(communityMessages).where(lt(communityMessages.createdAt, weekStart())).catch(() => {});
}

/** "Doshi #1234": número estable por navegador, sin revelar el id */
export function guestName(visitor: string) {
  const n = parseInt(createHash("sha256").update(`doshi:${visitor}`).digest("hex").slice(0, 8), 16) % 9000 + 1000;
  return `Doshi #${n}`;
}

/** Nombre de una cuenta: primer nombre + inicial del apellido ("Andrés G."), para no mostrar el nombre completo */
export function memberName(full: string) {
  const p = full.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[1][0].toUpperCase()}.` : p[0] || "Doshi";
}

/** Solo texto: sin saltos de línea excesivos ni caracteres de control; los enlaces se muestran como texto plano */
export function cleanText(t: string) {
  return t.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, COMMUNITY_MAX);
}
