import "server-only";
import { lt } from "drizzle-orm";
import { db, chatPhotos } from "@/db";

export const PHOTO_DAYS = 5; // las fotos del chat se borran solas después de estos días
export const MAX_PHOTO_BYTES = 6 * 1024 * 1024; // llegan ya reducidas desde el navegador (~300-800 KB)

/** Borra las fotos del chat con más de PHOTO_DAYS días (se llama al subir fotos y al abrir los chats del admin). */
export async function cleanupChatPhotos() {
  await db.delete(chatPhotos).where(lt(chatPhotos.createdAt, new Date(Date.now() - PHOTO_DAYS * 24 * 3600 * 1000))).catch(() => {});
}

/** Tipo real de la imagen por sus primeros bytes (no se confía en lo que diga el navegador) */
export function sniffImage(b: Buffer): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}
