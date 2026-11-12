import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { askGemini, buildSystemPrompt, chatbotEnabled } from "@/lib/chatbot";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

const body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1000) })).min(1).max(40),
});

// Límite sencillo por IP (en memoria, por instancia): evita que alguien agote la cuota gratis de Gemini
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 12;
}

const fallback = `Por ahora no puedo responder automáticamente 😿. Revisa las preguntas frecuentes en [Ayuda](/ayuda) o escríbenos a **${SITE.supportEmail}** (${SITE.supportHours}).`;

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Mensaje inválido" }, { status: 400 });

  if (!chatbotEnabled()) return NextResponse.json({ reply: fallback, configured: false });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (limited(ip)) return NextResponse.json({ reply: "Vas muy rápido 😅. Espera un momento y vuelve a escribirme." });

  // Solo las últimas 12 intervenciones, y la conversación debe empezar con el cliente
  let msgs = parsed.data.messages.slice(-12);
  while (msgs.length && msgs[0].role !== "user") msgs = msgs.slice(1);
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return NextResponse.json({ error: "Mensaje inválido" }, { status: 400 });

  const user = await getCurrentUser().catch(() => null);
  try {
    const system = await buildSystemPrompt(user ? { id: user.id, name: user.name } : null);
    const reply = await askGemini(system, msgs);
    return NextResponse.json({ reply });
  } catch (e) {
    console.error("[chatbot]", e);
    // Al administrador se le muestra el error técnico para poder diagnosticarlo
    if (user?.role === "ADMIN") return NextResponse.json({ reply: `Tuve un problema para responder.\n\nDetalle técnico (solo lo ve el admin): ${String((e as Error).message).slice(0, 400)}` });
    return NextResponse.json({ reply: `Tuve un problema para responder. Intenta de nuevo en un momento o escríbenos a **${SITE.supportEmail}**.` });
  }
}
