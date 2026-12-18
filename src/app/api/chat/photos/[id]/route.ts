import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, chatPhotos } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getConversation } from "@/lib/live-chat";

export const dynamic = "force-dynamic";

/** GET /api/chat/photos/:id[?c=&t=][&descargar=1] → la foto (solo para el admin o el dueño del chat). */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const u = new URL(req.url);
  const [p] = await db.select().from(chatPhotos).where(eq(chatPhotos.id, params.id.slice(0, 64)));
  if (!p) return NextResponse.json({ error: "La foto ya no está disponible (se borran a los 5 días)" }, { status: 404 });
  const me = await getCurrentUser().catch(() => null);
  let ok = me?.role === "ADMIN";
  if (!ok) {
    const conv = await getConversation(u.searchParams.get("c"), u.searchParams.get("t"));
    ok = conv?.id === p.conversationId;
  }
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 404 });
  const ext = p.mime === "image/png" ? "png" : p.mime === "image/webp" ? "webp" : "jpg";
  return new NextResponse(new Uint8Array(p.data), {
    headers: {
      "Content-Type": p.mime,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      ...(u.searchParams.get("descargar") ? { "Content-Disposition": `attachment; filename="doshi-cliente-${p.id.slice(0, 8)}.${ext}"` } : {}),
    },
  });
}
