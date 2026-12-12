import { readUpload } from "@/lib/upload-server";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { addMessage, createConversation, getConversation, toPublic } from "@/lib/live-chat";
import { clientIp, rateLimit } from "@/lib/security";
import { MAX_PROOF_BYTES, pendingTransferOrder, sniffProof, submitProof } from "@/lib/transfer";
import { formatCOP } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** POST /api/chat/proof (id, token, file) → el cliente envía por el chat el comprobante de su pedido pendiente. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión para enviar el comprobante de tu pedido." }, { status: 401 });
  if ((await rateLimit(`proof:${clientIp(req)}`, 12, 3600)).limited) return NextResponse.json({ error: "Demasiados archivos. Intenta más tarde." }, { status: 429 });
  const fd = await req.formData().catch(() => null);
  // Si el cliente aún no tiene chat en este navegador, se le crea uno
  const conv = (await getConversation(fd?.get("id"), fd?.get("token"))) ?? (await createConversation({ id: user.id, name: user.name, email: user.email }));
  if (conv.userId && conv.userId !== user.id) return NextResponse.json({ error: "Chat no encontrado" }, { status: 404 });
  const f = fd?.get("file");
  const up = await readUpload(f ?? null); // llega como texto base64 (ver lib/upload-client.ts) o como archivo
  if (!up) return NextResponse.json({ error: "Adjunta la foto o el PDF del comprobante" }, { status: 400 });
  if (up.size > MAX_PROOF_BYTES) return NextResponse.json({ error: "El archivo es muy pesado (máximo 10 MB)" }, { status: 400 });
  const data = up.data;
  const mime = sniffProof(data);
  if (!mime) return NextResponse.json({ error: "Solo se aceptan fotos (JPG, PNG, WEBP) o PDF" }, { status: 400 });

  const order = await pendingTransferOrder(user.id);
  if (!order) return NextResponse.json({ error: "No tienes pedidos pendientes de pago." }, { status: 409 });
  let proofId: string;
  try { ({ proofId } = await submitProof(order.id, { mime, data }, "chat")); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 409 }); }

  const userMsg = await addMessage(conv.id, "user", `📎 Comprobante de pago · ${order.reference}\n[[proof:${proofId}|${mime === "application/pdf" ? "pdf" : "img"}]]`);
  const botMsg = await addMessage(conv.id, "bot",
    `¡Gracias! 🙌 Recibí el comprobante de tu pedido **${order.reference}** por **${formatCOP(order.total)}**. Lo estamos verificando y te aviso aquí apenas el pago quede aprobado.`, "Doshi");
  return NextResponse.json({ id: conv.id, token: conv.token, messages: [toPublic(userMsg), toPublic(botMsg)] });
}
