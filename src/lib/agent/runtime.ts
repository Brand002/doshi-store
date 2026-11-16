import "server-only";
import { generateObject, generateText, stepCountIs, tool, type ModelMessage, type ToolSet } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import { asc, desc, eq } from "drizzle-orm";
import { db, agentActions, agentConversations, agentMessages, agentRuns, type AgentAttachment } from "@/db";
import { productImage } from "@/lib/utils";
import { SITE } from "@/lib/site";
import { categoryList, couponList, productBySlug, productList, salesSummary, specialDates } from "./data";
import { couponInput, describeCoupon, LIMITS, promoBarInput } from "./actions";

/*
 * Agente publicitario multi-agente (Vercel AI SDK + Gemini, gratis).
 *  - Coordinador: clasifica el pedido y lo pasa al especialista (handoff).
 *  - Especialistas con sus propias instrucciones y herramientas.
 *  - Guardrails: filtro de tema a la entrada + validación con topes en cada herramienta + confirmación del admin.
 *  - Traces: cada paso queda guardado en agent_runs.  - Sessions: conversaciones en agent_conversations/agent_messages.
 */

const MODELS = () => [...new Set([process.env.AGENT_MODEL, "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"].filter(Boolean) as string[])];
const google = () => createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY, ...(process.env.GEMINI_BASE_URL ? { baseURL: `${process.env.GEMINI_BASE_URL}/v1beta` } : {}) });
const retryable = (e: unknown) => /404|not found|no longer available|429|quota|rate|500|503|overloaded|unavailable|high demand|try again later|internal/i.test(String((e as Error)?.message ?? e));
const isBusy = (msg: string) => /503|overloaded|unavailable|high demand|try again later/i.test(msg);

/** Prueba los modelos en orden hasta que uno responda (Google retira modelos y el plan gratis tiene cuotas). */
async function withModel<T>(fn: (model: ReturnType<ReturnType<typeof google>>) => Promise<T>, onCall: () => void, onFail?: () => Promise<void>): Promise<T> {
  let last: unknown;
  for (const m of MODELS()) {
    try { onCall(); return await fn(google()(m)); } catch (e) {
      last = e;
      await onFail?.(); // deshace lo que alcanzó a proponer este intento (para no duplicar cupones ni imágenes)
      if (!retryable(e)) break;
    }
  }
  throw last;
}

export type AgentName = "redes" | "promociones" | "analisis" | "diseno" | "campana";
export const AGENT_LABEL: Record<AgentName | "coordinador", string> = {
  coordinador: "🧭 Coordinador", redes: "📱 Redes", promociones: "💸 Promociones", analisis: "📊 Análisis", diseno: "🖼️ Diseño", campana: "🎯 Campañas",
};

type Ctx = { conversationId: string; attachments: AgentAttachment[] };

const BRAND = `Marca: ${SITE.name} (también "tienda Puky"), tienda online en Colombia de merch de Doshi, un gatito/blob morado kawaii. Productos: mugs, camisetas, pines, botones, llaveros, stickers, posters, postales, peluches.
Tono: cercano, alegre y kawaii, en español de Colombia, con emojis con moderación (🐾💜✨). Público: jóvenes y fans de lo kawaii. Precios en pesos colombianos (COP).
Pagos: PSE, tarjetas, Nequi (Wompi). Envíos a todo Colombia. Sitio: tienda online (usa rutas como /producto/<slug> para enlazar).`;

const COMMON = `${BRAND}
Reglas:
- Usa SIEMPRE datos reales de las herramientas (productos, precios, ventas). No inventes productos ni precios.
- Hoy es ${"{HOY}"} (zona horaria Colombia).
- Responde en español, con formato claro: títulos en **negrita**, listas con "- ". Sé concreto y listo para copiar.
- Para crear o cambiar algo en la tienda (cupones, barra de promoción) usa las herramientas "proponer_…": NO se aplica nada hasta que el administrador confirme con el botón. Díselo en una frase.
- Límites: cupones de máximo ${LIMITS.maxPercent}% o ${LIMITS.maxFixed} COP y máximo ${LIMITS.maxDays} días. Nunca cambias precios de productos.`;

const PROMPTS: Record<AgentName, string> = {
  redes: `Eres el especialista en REDES SOCIALES y contenido. Escribes publicaciones para Instagram, Facebook, TikTok y WhatsApp (texto, hashtags, idea de foto o guion corto de reel), calendarios de contenido y mensajes para clientes (WhatsApp/correo) que el admin copia y envía.
Cuando escribas un post, da 2 o 3 variantes cortas. Para calendarios usa la herramienta de fechas especiales. Si ayuda, prepara una imagen con "preparar_imagen".`,
  promociones: `Eres el especialista en PROMOCIONES. Propones ofertas basadas en datos (ventas, stock, novedades, fechas especiales), creas cupones y la barra de promoción de la tienda.
Antes de proponer un cupón revisa los cupones existentes para no repetir códigos. Explica por qué recomiendas cada promoción con los datos.`,
  analisis: `Eres el especialista en ANÁLISIS de ventas. Respondes con números reales: qué se vende más y menos, stock alto sin rotación, ticket promedio, uso de cupones. Termina con 2 o 3 recomendaciones accionables de marketing.`,
  diseno: `Eres el especialista en DISEÑO de imágenes promocionales. Preparas imágenes (post cuadrado o historia) con la foto real del producto usando "preparar_imagen". Usa textos cortos y llamativos. Puedes preparar varias.`,
  campana: `Eres el coordinador de CAMPAÑAS completas: encadenas análisis, promociones, contenido y diseño. Para una campaña: 1) revisa datos y fechas, 2) propone el cupón y/o la barra, 3) escribe los posts del calendario, 4) prepara 1 o 2 imágenes. Presenta el plan ordenado por días.`,
};

function buildTools(ctx: Ctx, allow: string[]): ToolSet {
  const all: ToolSet = {
    ver_resumen_ventas: tool({
      description: "Resumen de ventas pagadas de los últimos N días: pedidos, ventas, ticket promedio, más vendidos y unidades por categoría.",
      inputSchema: z.object({ dias: z.number().int().min(1).max(365).default(30) }),
      execute: async ({ dias }) => salesSummary(dias),
    }),
    ver_productos: tool({
      description: "Lista productos activos con precio, stock, unidades vendidas en 30 días y fechas. Orden: mas_vendidos, menos_vendidos, stock_alto, nuevos, precio.",
      inputSchema: z.object({
        categoria: z.string().max(60).optional(),
        orden: z.enum(["mas_vendidos", "menos_vendidos", "stock_alto", "nuevos", "precio"]).default("mas_vendidos"),
        limite: z.number().int().min(1).max(40).default(12),
      }),
      execute: async (a) => productList(a),
    }),
    ver_categorias: tool({ description: "Categorías de la tienda con cantidad de productos.", inputSchema: z.object({}), execute: async () => categoryList() }),
    fechas_especiales: tool({
      description: "Fechas comerciales de Colombia en los próximos días (Amor y Amistad, Black Friday, Navidad, Día del Gato…) con ideas.",
      inputSchema: z.object({ dias: z.number().int().min(7).max(366).default(60), desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
      execute: async ({ dias, desde }) => specialDates(desde, dias),
    }),
    listar_cupones: tool({ description: "Cupones existentes con su estado, usos y vencimiento.", inputSchema: z.object({}), execute: async () => couponList() }),
    proponer_cupon: tool({
      description: "Propone crear un cupón de descuento. NO se crea hasta que el administrador lo confirme.",
      inputSchema: couponInput,
      execute: async (v) => {
        const summary = await describeCoupon(v).catch((e: Error) => { throw e; });
        return propose(ctx, "create_coupon", v, summary);
      },
    }),
    proponer_desactivar_cupon: tool({
      description: "Propone desactivar un cupón existente. NO se aplica hasta que el administrador lo confirme.",
      inputSchema: z.object({ codigo: z.string().max(20) }),
      execute: async (v) => propose(ctx, "disable_coupon", v, `Desactivar el cupón ${v.codigo.toUpperCase()}`),
    }),
    proponer_barra_promo: tool({
      description: `Propone el texto de la barra de promoción que se ve arriba en toda la tienda (máx. ${LIMITS.maxPromoChars} caracteres). NO se publica hasta que el administrador confirme.`,
      inputSchema: promoBarInput,
      execute: async (v) => propose(ctx, "set_promo_bar", v, `Barra de promoción: “${v.texto}”${v.fin ? ` hasta el ${v.fin}` : ""}`),
    }),
    proponer_quitar_barra: tool({
      description: "Propone quitar la barra de promoción de la tienda.",
      inputSchema: z.object({}),
      execute: async () => propose(ctx, "hide_promo_bar", {}, "Quitar la barra de promoción de la tienda"),
    }),
    preparar_imagen: tool({
      description: "Prepara una imagen promocional (post 1080x1080 o historia 1080x1920) con la foto del producto, títulos, precio y cupón. Se muestra al admin para descargar.",
      inputSchema: z.object({
        producto_slug: z.string().max(120).optional().describe("slug del producto (de ver_productos)"),
        formato: z.enum(["post", "historia"]).default("post"),
        titulo: z.string().max(40),
        subtitulo: z.string().max(90).optional(),
        precio_texto: z.string().max(30).optional().describe("ej: $35.000 o 2x1"),
        insignia: z.string().max(14).optional().describe("ej: -20%, NUEVO, ¡VOLVIÓ!"),
        cupon: z.string().max(20).optional(),
      }),
      execute: async (v) => {
        const p = v.producto_slug ? await productBySlug(v.producto_slug) : null;
        if (v.producto_slug && !p) return { error: `No existe el producto ${v.producto_slug}` };
        const spec = { ...v, imagen: p ? productImage(p) : null, producto: p?.name ?? null };
        ctx.attachments.push({ kind: "image", spec });
        return { ok: true, nota: "Imagen preparada y mostrada al administrador para descargar." };
      },
    }),
  };
  return Object.fromEntries(Object.entries(all).filter(([k]) => allow.includes(k)));
}

async function propose(ctx: Ctx, type: string, payload: unknown, summary: string) {
  const [a] = await db.insert(agentActions).values({ conversationId: ctx.conversationId, type, payload: payload as object, summary }).returning();
  ctx.attachments.push({ kind: "action", id: a.id });
  return { ok: true, estado: "pendiente de confirmación del administrador", resumen: summary };
}

const TOOLS: Record<AgentName, string[]> = {
  redes: ["ver_productos", "ver_categorias", "fechas_especiales", "listar_cupones", "preparar_imagen"],
  promociones: ["ver_resumen_ventas", "ver_productos", "ver_categorias", "fechas_especiales", "listar_cupones", "proponer_cupon", "proponer_desactivar_cupon", "proponer_barra_promo", "proponer_quitar_barra", "preparar_imagen"],
  analisis: ["ver_resumen_ventas", "ver_productos", "ver_categorias", "listar_cupones"],
  diseno: ["ver_productos", "listar_cupones", "preparar_imagen"],
  campana: ["ver_resumen_ventas", "ver_productos", "ver_categorias", "fechas_especiales", "listar_cupones", "proponer_cupon", "proponer_barra_promo", "preparar_imagen"],
};

const routeSchema = z.object({
  agente: z.enum(["redes", "promociones", "analisis", "diseno", "campana", "fuera_de_tema"]),
  motivo: z.string().max(200),
});

/** Plan B si el coordinador no responde: elegir por palabras clave */
function keywordRoute(t: string): AgentName {
  const s = t.toLowerCase();
  if (/campañ|black friday|navidad completa|plan completo/.test(s)) return "campana";
  if (/cup[oó]n|descuento|promo|oferta|barra|2x1|rebaja/.test(s)) return "promociones";
  if (/vend|venta|stock|inventario|anali|n[uú]mero|estad/.test(s)) return "analisis";
  if (/imagen|dise[ñn]|banner|historia|flyer|arte/.test(s)) return "diseno";
  return "redes";
}

export type RunResult = { agent: AgentName | "coordinador"; text: string; attachments: AgentAttachment[]; runId: string; blocked?: boolean };

export async function runAgent(opts: { conversationId: string; input: string; adminName: string }): Promise<RunResult> {
  const t0 = Date.now();
  const steps: { t: number; kind: string; name?: string; data?: unknown }[] = [];
  const log = (kind: string, name?: string, data?: unknown) => steps.push({ t: Date.now() - t0, kind, name, data });
  let calls = 0;
  const ctx: Ctx = { conversationId: opts.conversationId, attachments: [] };
  const today = new Intl.DateTimeFormat("es-CO", { dateStyle: "full", timeZone: "America/Bogota" }).format(new Date());
  const todayISO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());

  // Historial de la conversación (memoria)
  const prev = await db.select().from(agentMessages).where(eq(agentMessages.conversationId, opts.conversationId)).orderBy(desc(agentMessages.createdAt)).limit(12);
  const history: ModelMessage[] = prev.reverse().map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  const messages: ModelMessage[] = [...history, { role: "user", content: opts.input }];

  let agent: AgentName = "redes";
  let route = "";
  let status: "ok" | "error" | "blocked" = "ok";
  let text = "";
  let error: string | null = null;

  try {
    if (!process.env.GEMINI_API_KEY) throw new Error("Falta GEMINI_API_KEY en Vercel");
    // 1) Coordinador + guardrail de entrada
    try {
      const r = await withModel((model) => generateObject({
        model, schema: routeSchema, maxRetries: 2,
        system: `Eres el COORDINADOR del equipo de marketing de ${SITE.name}. Elige qué especialista atiende el último mensaje:
- redes: posts, captions, hashtags, calendario de contenido, ideas de reels, mensajes para clientes.
- promociones: cupones, descuentos, ofertas, barra de promoción, qué promocionar.
- analisis: preguntas de ventas, stock, qué se vende más/menos, números.
- diseno: imágenes, banners, historias, artes para redes.
- campana: campañas completas que mezclan varias cosas (ej. "arma la campaña de Navidad").
- fuera_de_tema: NADA que ver con marketing/ventas de la tienda (tareas escolares, código, temas personales, política…) o pedidos peligrosos/engañosos (publicidad falsa, suplantar marcas, spam).
Ten en cuenta la conversación previa: si el mensaje es una continuación ("hazlo más corto", "sí, créalo"), elige el mismo especialista que corresponda al tema.`,
        messages: messages.slice(-6),
      }), () => calls++);
      route = r.object.motivo;
      log("coordinador", r.object.agente, { motivo: r.object.motivo });
      if (r.object.agente === "fuera_de_tema") {
        status = "blocked";
        text = "Solo puedo ayudarte con el marketing de la tienda: publicaciones, promociones, cupones, análisis de ventas e imágenes promocionales. ¿Qué quieres promocionar? 🐾";
        log("guardrail", "fuera_de_tema", { motivo: route });
        return await finish();
      }
      agent = r.object.agente;
    } catch (e) {
      agent = keywordRoute(opts.input);
      route = "Elegido por palabras clave (el coordinador no respondió)";
      log("coordinador", agent, { error: String((e as Error).message).slice(0, 200) });
    }

    // 2) Especialista con sus herramientas
    const tools = buildTools(ctx, TOOLS[agent]);
    const rollback = async () => {
      const ids = ctx.attachments.filter((a) => a.kind === "action").map((a) => (a as { id: string }).id);
      for (const id of ids) await db.update(agentActions).set({ status: "discarded", result: "Descartada automáticamente: la IA falló a mitad de la respuesta" }).where(eq(agentActions.id, id)).catch(() => {});
      ctx.attachments.length = 0;
    };
    // maxRetries: la IA reintenta sola cada paso que falle por saturación (con espera creciente) sin repetir los pasos ya hechos
    const r = await withModel((model) => generateText({
      model, tools, maxRetries: 2, stopWhen: stepCountIs(agent === "campana" ? 10 : 7),
      system: `${COMMON.replace("{HOY}", `${today} (${todayISO})`)}\n\n${PROMPTS[agent]}`,
      messages,
      onStepFinish: (st) => {
        for (const c of st.toolCalls) log("herramienta", c.toolName, { entrada: c.input });
        for (const r of st.toolResults) log("resultado", r.toolName, { salida: JSON.stringify(r.output).slice(0, 1500) });
        if (st.text) log("texto", agent, { texto: st.text.slice(0, 500) });
      },
    }), () => calls++, rollback);
    text = r.text.trim() || (ctx.attachments.length ? "Listo, revisa lo que preparé abajo 👇" : "No pude generar una respuesta. Intenta reformular.");
  } catch (e) {
    status = "error";
    error = String((e as Error).message ?? e).slice(0, 500);
    log("error", undefined, { error });
    text = /429|quota|rate/i.test(error)
      ? "Llegamos al límite gratuito de la IA por ahora ⏳. Espera un minuto e inténtalo de nuevo."
      : isBusy(error)
        ? "Los servidores de Google (Gemini) están saturados en este momento 😿. Ya lo intenté varias veces y con otros modelos; espera uno o dos minutos y vuelve a enviar tu mensaje."
        : `Tuve un problema para responder. Detalle: ${error}`;
  }
  return finish();

  async function finish(): Promise<RunResult> {
    const [run] = await db.insert(agentRuns).values({
      conversationId: opts.conversationId, adminName: opts.adminName, input: opts.input.slice(0, 2000), agent: status === "blocked" ? "coordinador" : agent, route, status, error, steps, llmCalls: calls, ms: Date.now() - t0,
    }).returning({ id: agentRuns.id });
    return { agent: status === "blocked" ? "coordinador" : agent, text, attachments: ctx.attachments, runId: run.id, blocked: status === "blocked" };
  }
}

/** Título corto para la conversación a partir del primer mensaje (sin gastar IA) */
export const titleFrom = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 60) || "Nueva conversación";

export async function conversationMessages(conversationId: string) {
  const msgs = await db.select().from(agentMessages).where(eq(agentMessages.conversationId, conversationId)).orderBy(asc(agentMessages.createdAt));
  const actionIds = msgs.flatMap((m) => m.attachments.filter((a) => a.kind === "action").map((a) => (a as { id: string }).id));
  const actions = actionIds.length ? await db.select().from(agentActions).where(eq(agentActions.conversationId, conversationId)) : [];
  return { msgs, actions };
}

export { agentConversations };
