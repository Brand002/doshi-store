// Configura esta URL en el panel de Wompi → Desarrolladores → "URL de eventos":
//   https://TU-DOMINIO/api/webhooks/wompi
import { NextResponse } from "next/server";
import { applyTransaction, verifyEventSignature, wompiEnv, type WompiTransaction } from "@/lib/wompi";

export async function POST(req: Request) {
  const event = await req.json().catch(() => null);
  if (!event?.data?.transaction || !event?.signature) return NextResponse.json({ ok: false }, { status: 400 });

  if (!verifyEventSignature(event)) {
    console.warn("[wompi] firma de evento inválida");
    return NextResponse.json({ ok: false, error: "invalid signature" }, { status: 401 });
  }

  // Un evento de pruebas no debe tocar pedidos cuando la tienda ya cobra en producción (y al revés)
  const expected = wompiEnv() === "production" ? "prod" : "test";
  if (event.environment && event.environment !== expected) {
    console.warn(`[wompi] evento de ambiente "${event.environment}" ignorado (la tienda está en "${expected}")`);
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (event.event === "transaction.updated") {
    await applyTransaction(event.data.transaction as WompiTransaction);
  }
  // Wompi reintenta si no recibe 200
  return NextResponse.json({ ok: true });
}
