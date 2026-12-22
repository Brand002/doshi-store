import "server-only";
import { unitWeight } from "./extras";
import { and, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db, categories, orders, products, settings, type ShipQuote } from "@/db";
import { daneCode, daneCode8, findCity } from "./dane";
import { getSender, contentByCategory } from "./shipments";
import { shippingFor } from "./utils";
import { memo } from "./memo";
import { PICKUP_CUTOFF, bogotaNow, nextWeekday } from "./delivery";

/* Envíoclick (https://apidoc.envioclickpro.com.co): cotiza con varias transportadoras,
   genera la guía real (con recolección) y da el rastreo. Todas las llamadas salen del servidor. */

const BASE = process.env.ENVIOCLICK_BASE_URL || "https://api.envioclickpro.com.co/api/v2"; // la variable solo se usa en pruebas locales

export type EnvioclickSettings = {
  enabled: boolean; // cotizar en el checkout con Envíoclick (si no, tarifa fija)
  sandbox: boolean; // guías de prueba: no se cobran ni se recogen
  weight: number; length: number; width: number; height: number; // paquete típico (kg / cm)
  margin: number; // (antiguo) ya no se usa: ahora es chargePackaging + el costo de empaque de Finanzas
  chargePackaging: boolean; // sumar el empaque al envío (el cliente ve un solo valor)
  roundTo: number; // redondeo hacia arriba del precio al cliente
  choose: "cheapest" | "fastest";
  carriers: string[]; // transportadoras permitidas (vacío = todas)
  requestPickup: boolean; // pedir que pasen a recoger
  autoGuide: boolean; // generar la guía sola al pasar el pedido a "Alistando"
  unitWeight: number; // gramos por unidad para productos sin peso registrado
  packWeight: number; // gramos del empaque (caja, sobre, vinipel) que se suman al pedido
  catPkgs: Record<string, CatPkg>; // empaque por categoría (id → medidas), ej. Posters en sobre rígido 61×50×2
};
export type Dims = { length: number; width: number; height: number };
/** Empaque de una categoría: medidas propias (opcional) y `stack` = cm que suma cada unidad cuando va
 *  encima del empaque más grande (ej. camiseta doblada sobre el sobre del póster, todo envuelto en vinipel). */
export type CatPkg = Partial<Dims> & { stack?: number; weight?: number }; // weight: g por unidad si el producto no tiene peso propio
const fullDims = (p?: CatPkg): Dims | null => (p?.length && p.width && p.height ? { length: p.length, width: p.width, height: p.height } : null);
export const EC_DEFAULTS: EnvioclickSettings = {
  enabled: true, sandbox: true, weight: 1, length: 20, width: 15, height: 10,
  margin: 0, chargePackaging: false, roundTo: 100, choose: "cheapest", carriers: [], requestPickup: true, autoGuide: false,
  unitWeight: 250, packWeight: 100, catPkgs: {},
};

export const EC_CARRIERS = ["Coordinadora", "Envía", "Interrapidísimo", "Servientrega", "TCC", "99 Minutos", "Mensajeros Urbanos", "Pibox"];

/** La API key limpia: sin espacios ni saltos de línea (al copiarla a mano suele venir partida en dos líneas)
 *  y, si se pegó con texto alrededor ("Mi API key es: …"), solo el código. */
export function ecKey() {
  const raw = (process.env.ENVIOCLICK_API_KEY ?? "").replace(/\s+/g, "");
  const uuid = raw.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return uuid ? uuid[0] : raw;
}
export const ecKeySet = () => Boolean(ecKey());
/** Pista segura para comparar con la que muestra Envíoclick (sin revelarla) */
export function ecKeyHint() {
  const k = ecKey();
  if (!k) return null;
  return { last4: k.slice(-4), length: k.length, uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k), cleaned: k !== (process.env.ENVIOCLICK_API_KEY ?? "") };
}

export async function getEcSettings(): Promise<EnvioclickSettings> {
  const [row] = await db.select().from(settings).where(eq(settings.key, "envioclick")).catch(() => []);
  return { ...EC_DEFAULTS, ...((row?.value ?? {}) as Partial<EnvioclickSettings>) };
}

export async function saveEcSettings(s: EnvioclickSettings) {
  await db.insert(settings).values({ key: "envioclick", value: s })
    .onConflictDoUpdate({ target: settings.key, set: { value: s, updatedAt: new Date() } });
}

/* ───────── Llamadas a la API ───────── */

type EcResponse<T> = { status: string; status_codes?: number[]; status_messages?: unknown; data: T };

function errorText(m: unknown): string {
  if (!m) return "";
  if (typeof m === "string") return m;
  if (Array.isArray(m)) return m.map(errorText).filter(Boolean).join(" · ");
  if (typeof m === "object") return Object.entries(m as Record<string, unknown>).map(([k, v]) => {
    const t = errorText(v);
    return k === "error" || k === "request" ? t : t ? `${k}: ${t}` : k;
  }).filter(Boolean).join(" · ");
  return String(m);
}

async function ec<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const key = ecKey();
  if (!key) throw new Error("Falta ENVIOCLICK_API_KEY en el servidor");
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: key,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": process.env.ENVIOCLICK_USER_AGENT?.trim() || "DoshiStore/1.0",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
    cache: "no-store",
  });
  const text = await res.text();
  let json: EcResponse<T> | null = null;
  try { json = JSON.parse(text); } catch { /* respuesta no JSON */ }
  if (!json) throw new Error(`Envíoclick respondió ${res.status}: ${text.slice(0, 160) || "sin contenido"}`);
  if (json.status !== "OK") {
    const msg = errorText(json.status_messages) || errorText((json as { message?: unknown }).message) || `error ${res.status}`;
    throw new Error(`Envíoclick: ${msg}`.slice(0, 400));
  }
  return json.data;
}

export type Rate = {
  idRate: number; idProduct: number; product: string; idCarrier: number; carrier: string;
  flete: number; minimumInsurance: number; extraInsurance: number; deliveryDays: number; cod: boolean;
};
type Pkg = { weight: number; length: number; width: number; height: number };

/** Envíoclick rechaza textos fuera de rango (ej. dirección 2–50, descripción 2–25): se recortan y se rellenan */
export function fit(s: string | null | undefined, max: number, fallback = "N/A") {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  const v = t.length >= 2 ? t : fallback;
  return v.length > max ? v.slice(0, max).trim() : v;
}

/** Peso que se manda a Envíoclick: kilos enteros hacia arriba (las transportadoras cobran por kilo y la API
 *  rechaza la guía si el peso con decimales no coincide con el de la tarifa, ej. "1.1" vs "1.10"). */
export const billableKg = (kg: number) => Math.max(1, Math.ceil(Math.round((kg || 0) * 100) / 100));

const rateCache = new Map<string, { at: number; rates: Rate[] }>();

/** Tarifas de todas las transportadoras de origen → destino para un paquete */
export async function quoteRates(opts: { origin5: string; originAddress: string; dest5: string; destAddress: string; contentValue: number; pkg: Pkg; fresh?: boolean }) {
  const value = Math.max(10000, Math.round(opts.contentValue));
  const key = [opts.origin5, opts.dest5, billableKg(opts.pkg.weight), opts.pkg.length, opts.pkg.width, opts.pkg.height, Math.ceil(value / 20000)].join("|");
  const hit = rateCache.get(key);
  if (!opts.fresh && hit && Date.now() - hit.at < 15 * 60_000) return hit.rates;
  const data = await ec<{ rates: Rate[] }>("/quotation", {
    packages: [{ weight: billableKg(opts.pkg.weight), height: opts.pkg.height, width: opts.pkg.width, length: opts.pkg.length }],
    description: "Accesorios de regalo", // Envíoclick: 2 a 25 caracteres
    contentValue: value,
    origin: { daneCode: daneCode8(opts.origin5), address: fit(opts.originAddress || "Centro", 50) },
    destination: { daneCode: daneCode8(opts.dest5), address: fit(opts.destAddress || "Centro", 50) },
  });
  const rates = (data?.rates ?? []).filter((r) => !r.cod && r.flete > 0);
  rateCache.set(key, { at: Date.now(), rates });
  if (rateCache.size > 500) rateCache.delete(rateCache.keys().next().value!);
  return rates;
}

/** Lo que cuesta la guía de verdad: flete + seguro mínimo + seguro extra por el valor declarado
 *  (la guía se genera asegurada por el valor del pedido; si se cotiza sin el extra, el checkout cobra de menos). */
export const rateCost = (r: Rate) => Math.round(r.flete + (r.minimumInsurance || 0) + (r.extraInsurance || 0));

export function pickRate(rates: Rate[], s: EnvioclickSettings, prefer?: Pick<ShipQuote, "idCarrier" | "idProduct"> | null) {
  const k = (c: string) => c.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const allowed = s.carriers.length ? rates.filter((r) => s.carriers.some((c) => k(c) === k(r.carrier))) : rates;
  const pool = allowed.length ? allowed : rates;
  if (prefer) {
    const same = pool.find((r) => r.idCarrier === prefer.idCarrier && r.idProduct === prefer.idProduct) ?? pool.find((r) => r.idCarrier === prefer.idCarrier);
    if (same) return same;
  }
  const sorted = [...pool].sort((a, b) => s.choose === "fastest"
    ? a.deliveryDays - b.deliveryDays || rateCost(a) - rateCost(b)
    : rateCost(a) - rateCost(b) || a.deliveryDays - b.deliveryDays);
  return sorted[0] ?? null;
}

const pretty = (c: string) => c.toLowerCase().replace(/(^|\s|-)\S/g, (m) => m.toUpperCase()).replace("Interrapidisimo", "Interrapidísimo").replace("Envia", "Envía");

/** Precio del envío para el cliente: guía real + empaque (si está activado), redondeado. Un solo valor. */
export function priceFor(r: Rate, s: EnvioclickSettings, packaging = 0) {
  const step = Math.max(1, s.roundTo || 1);
  return Math.ceil((rateCost(r) + (s.chargePackaging ? Math.max(0, packaging) : 0)) / step) * step;
}

async function packagingCost() {
  const { getFinanceSettings } = await import("./finance");
  return (await getFinanceSettings()).packagingCost || 0;
}

async function origin() {
  const sender = await getSender();
  const code = daneCode(sender.ciudad || "Girardot", sender.depto || "Cundinamarca") ?? "25307";
  return { sender, code };
}

export type ShippingQuoteResult =
  | { ok: true; cost: number; free: boolean; quote: ShipQuote; dane: string | null }
  | { ok: false; error: string };

/**
 * Precio del envío para el checkout. Con Envíoclick activo cotiza a la ciudad del cliente;
 * si la API falla usa la tarifa fija para no frenar la venta.
 */
export async function shippingQuoteFor(input: { city: string; department: string; country?: string; address?: string; subtotal: number; weightKg?: number; dims?: Dims }): Promise<ShippingQuoteResult> {
  const free = Number(process.env.FREE_SHIPPING_FROM ?? 0);
  const isFree = input.subtotal > 0 && free > 0 && input.subtotal >= free;
  const s = await getEcSettings();
  const pack = s.chargePackaging ? await packagingCost() : 0;
  const fixed = (dane: string | null): ShippingQuoteResult => {
    const base = shippingFor(input.subtotal);
    const cost = base > 0 ? base + pack : 0;
    return { ok: true, cost, free: cost === 0, dane, quote: { carrier: "", product: "", idCarrier: 0, idProduct: 0, flete: 0, insurance: 0, days: 0, price: cost, source: "fijo" } };
  };
  const colombia = !input.country || /colombia/i.test(input.country);
  const dane = colombia ? daneCode(input.city, input.department) : null;
  if (!ecKeySet() || !s.enabled || !colombia) return fixed(dane);
  if (!dane) return { ok: false, error: "No encontramos esa ciudad. Elígela de la lista para calcular el envío." };
  try {
    const o = await origin();
    const dims = input.dims ?? { length: s.length, width: s.width, height: s.height };
    const pkg = { ...dims, weight: input.weightKg ?? s.weight }; // peso real del pedido; medidas del empaque que le toca
    const rates = await quoteRates({ origin5: o.code, originAddress: o.sender.dir, dest5: dane, destAddress: input.address ?? "", contentValue: input.subtotal, pkg });
    const r = pickRate(rates, s);
    if (!r) return { ok: false, error: "Ninguna transportadora llega a esa ciudad por ahora. Escríbenos por el chat y te ayudamos." };
    const price = priceFor(r, s, pack);
    return {
      ok: true, cost: isFree ? 0 : price, free: isFree, dane,
      quote: { carrier: pretty(r.carrier), product: r.product, idCarrier: r.idCarrier, idProduct: r.idProduct, flete: r.flete, insurance: (r.minimumInsurance || 0) + (r.extraInsurance || 0), days: r.deliveryDays, price, pack: s.chargePackaging ? pack : 0, weightKg: pkg.weight, dims, source: "envioclick" },
    };
  } catch (e) {
    console.error("[envioclick] cotización falló, se usa la tarifa fija:", (e as Error).message);
    return fixed(dane);
  }
}

/* ───────── Peso del pedido ───────── */

/** Peso total del pedido en kg (suma de los productos + empaque) y el empaque que le toca:
 *  cada categoría puede tener su empaque (Envíos → Empaque por categoría); si el pedido mezcla, manda el más grande
 *  (lo demás va adentro). Sin empaque propio se usa el paquete típico. */
export async function orderWeightKg(items: { productId: string | null; quantity: number; size?: string | null }[], s?: EnvioclickSettings) {
  const st = s ?? (await getEcSettings());
  const ids = [...new Set(items.map((i) => i.productId).filter(Boolean))] as string[];
  const rows = ids.length ? await db.select({ id: products.id, weight: products.weight, sizeWeights: products.sizeWeights, categoryId: products.categoryId }).from(products).where(inArray(products.id, ids)) : [];
  const w = new Map(rows.map((r) => [r.id, r]));
  let grams = 0, missing = 0;
  for (const it of items) {
    const r = it.productId ? w.get(it.productId) : undefined;
    // Peso de su talla (camisetas) o el peso general del producto
    const g = r ? unitWeight(r.weight, r.sizeWeights, it.size) : null;
    const cat = r?.categoryId ? st.catPkgs?.[r.categoryId]?.weight : undefined; // peso por defecto de la categoría
    if (!g && !cat) missing += it.quantity;
    grams += (g ?? cat ?? st.unitWeight) * it.quantity;
  }
  if (items.length) grams += st.packWeight;
  const typical: Dims = { length: st.length, width: st.width, height: st.height };
  const vol = (d: Dims) => d.length * d.width * d.height;
  // 1) El empaque base es el más grande del pedido
  const lines = items.map((it) => {
    const c = it.productId ? w.get(it.productId)?.categoryId : null;
    const cp = c ? st.catPkgs?.[c] : undefined;
    return { qty: it.quantity, d: fullDims(cp) ?? typical, stack: cp?.stack ?? 0 };
  });
  let base = -1;
  lines.forEach((l, i) => { if (base < 0 || vol(l.d) > vol(lines[base].d)) base = i; });
  const dims: Dims = base >= 0 ? { ...lines[base].d } : { ...typical };
  // 2) Lo que se apila encima (ej. camisetas dobladas) suma su grosor; lo demás va adentro y no cambia medidas
  let extra = 0;
  lines.forEach((l, i) => { extra += l.stack * (i === base ? l.qty - 1 : l.qty); });
  if (extra > 0) dims.height = Math.ceil((dims.height + extra) * 10) / 10;
  return { kg: Math.max(0.1, Math.round(grams / 100) / 10), missing, dims };
}

/** ¿El pedido lleva algún producto marcado como frágil? */
export async function hasFragile(items: { productId: string | null }[]) {
  const ids = [...new Set(items.map((i) => i.productId).filter(Boolean))] as string[];
  if (!ids.length) return false;
  const rows = await db.select({ id: products.id }).from(products).where(and(inArray(products.id, ids), eq(products.fragile, true)));
  return rows.length > 0;
}

/* ───────── Guías ───────── */

/** Día de recolección en hora de Colombia, aaaa-mm-dd: hoy antes del mediodía (lun–vie) o el siguiente día hábil */
export function nextPickupDate(from = new Date()) {
  const now = bogotaNow(from);
  const sameDay = now.getDay() >= 1 && now.getDay() <= 5 && (now.getHours() < PICKUP_CUTOFF.h || (now.getHours() === PICKUP_CUTOFF.h && now.getMinutes() < PICKUP_CUTOFF.m));
  const bog = sameDay ? now : nextWeekday(now); // Envíoclick recoge el mismo día si se pide antes de las 12:30 p. m. (lun–vie)
  return `${bog.getFullYear()}-${String(bog.getMonth() + 1).padStart(2, "0")}-${String(bog.getDate()).padStart(2, "0")}`;
}

const splitName = (n: string) => {
  const p = n.trim().split(/\s+/);
  if (p.length === 1) return { firstName: fit(p[0], 40), lastName: "N/A" };
  const cut = p.length >= 4 ? 2 : 1;
  return { firstName: fit(p.slice(0, cut).join(" "), 40), lastName: fit(p.slice(cut).join(" "), 40) };
};
const phone10 = (t: string) => t.replace(/\D/g, "").slice(-10);

/** Parte un texto en dos trozos sin cortar palabras (para campos con límite de caracteres) */
function splitWords(t: string, [a, b]: [number, number]): [string, string] {
  const take = (txt: string, max: number) => {
    if (txt.length <= max) return [txt, ""];
    const cut = txt.lastIndexOf(" ", max);
    const i = cut > max * 0.5 ? cut : max;
    return [txt.slice(0, i).trim(), txt.slice(i).trim()];
  };
  const [p1, rest] = take(t, a);
  const [p2] = take(rest, b);
  return [p1, p2];
}

export type GuideInput = Pkg & { requestPickup: boolean; pickupDate: string };

export async function generateEcGuide(orderId: string, input?: Partial<GuideInput>) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { items: true } });
  if (!o) throw new Error("Pedido no encontrado");
  if (o.ecOrderId) throw new Error("Este pedido ya tiene una guía de Envíoclick");
  if (!["PAID", "PREPARING", "SHIPPED"].includes(o.status)) throw new Error("Solo se generan guías de pedidos pagados");
  const s = await getEcSettings();
  const ow = await orderWeightKg(o.items, s);
  const pkg: Pkg = { weight: input?.weight || ow.kg, length: input?.length || ow.dims.length, width: input?.width || ow.dims.width, height: input?.height || ow.dims.height };
  const dest = o.shipDane ?? daneCode(o.shipCity, o.shipDepartment);
  if (!dest) throw new Error(`No se reconoce la ciudad “${o.shipCity}, ${o.shipDepartment}”. Corrígela en los datos del pedido.`);
  const { sender, code: orig } = await origin();
  const missing = [!sender.nombre && "nombre", !sender.tel && "teléfono", !sender.email && "correo", !sender.dir && "dirección"].filter(Boolean);
  if (missing.length) throw new Error(`Completa el remitente en Panel → Envíos (${missing.join(", ")}).`);

  const rates = await quoteRates({ origin5: orig, originAddress: sender.dir, dest5: dest, destAddress: o.shipAddress, contentValue: o.subtotal, pkg, fresh: true });
  const r = pickRate(rates, s, o.shipQuote?.source === "envioclick" ? o.shipQuote : null);
  if (!r) throw new Error("Envíoclick no devolvió tarifas para este destino");

  const sandbox = s.sandbox;
  const requestPickup = input?.requestPickup ?? s.requestPickup;
  const from = splitName(sender.nombre);
  const to = splitName(o.shipName);
  // Si el pedido lleva algo frágil se marca en el contenido y en las observaciones (Coordinadora imprime estas en la etiqueta)
  const fragile = await hasFragile(o.items);
  const content = await contentByCategory(o.items);
  const description = fit(fragile ? `FRÁGIL ${content}` : content, 25, fragile ? "FRÁGIL" : "Accesorios de regalo");
  // Nota del cliente (ej. "Conjunto X, torre 5, apto 506"): va en barrio y calle cruzada, que la transportadora imprime
  // junto a la dirección. Las observaciones (máx. 25 caracteres) llevan "FRAGIL CUIDADO" o el comienzo de la nota.
  const note = (o.notes ?? "").replace(/\s+/g, " ").trim();
  const build = (lim: [number, number]) => {
    const [a, b] = splitWords(note, lim);
    return { suburb: a || "N/A", crossStreet: b || "N/A", fits: a.length + (b ? b.length + 1 : 0) >= note.length };
  };
  const send = (n: ReturnType<typeof build>) => ec<{ idOrder: number; tracker: string; url: string }>(sandbox ? "/shipment_sandbox" : "/shipment", {
    idRate: r.idRate,
    myShipmentReference: o.reference, // sale como "Ref:" en la guía
    // external_order_id ya no se envía: Coordinadora lo pegaba en "Observaciones Cliente" como "Doc. DOSHI-…"
    requestPickup,
    pickupDate: input?.pickupDate || nextPickupDate(),
    insurance: true,
    description,
    contentValue: Math.max(10000, o.subtotal),
    packages: [{ weight: billableKg(pkg.weight), height: pkg.height, width: pkg.width, length: pkg.length }],
    origin: {
      company: "Doshi Store", ...from, email: sender.email, phone: phone10(sender.tel),
      address: fit(sender.dir, 50), suburb: fit(sender.barrio, 40, "Centro"), crossStreet: "N/A", reference: "N/A", daneCode: daneCode8(orig),
    },
    destination: {
      company: "N/A", ...to, email: o.shipEmail, phone: phone10(o.shipPhone),
      address: fit(o.shipAddress, 50), suburb: n.suburb, crossStreet: n.crossStreet, reference: fit(fragile ? "FRAGIL CUIDADO" : note, 25), daneCode: daneCode8(dest),
    },
  });
  let n = build([40, 35]);
  let data: Awaited<ReturnType<typeof send>>;
  try { data = await send(n); }
  catch (e) {
    // Si Envíoclick no acepta ese largo en barrio/calle, se reintenta más corto
    if (!note || !/suburb|crossStreet|barrio|calle/i.test((e as Error).message)) throw e;
    n = build([25, 25]);
    data = await send(n);
  }
  if (!data?.idOrder) throw new Error("Envíoclick no devolvió el número de la guía");
  const cost = rateCost(r);
  await db.update(orders).set({
    ecOrderId: data.idOrder, ecTracker: data.tracker || null, ecLabelUrl: data.url || null, ecCost: cost,
    ecStatus: requestPickup ? "Pendiente de recolección" : "Guía generada", ecSandbox: sandbox, ecCheckedAt: new Date(),
    ecDetail: { flete: Math.round(r.flete), insurance: Math.round((r.minimumInsurance || 0) + (r.extraInsurance || 0)), ...pkg, weight: billableKg(pkg.weight) },
    shipDane: dest, carrier: pretty(r.carrier), trackingNumber: data.tracker || String(data.idOrder),
    ...(o.status === "PAID" ? { status: "PREPARING" as const } : {}),
  }).where(eq(orders.id, o.id));
  // El bot le manda al cliente la guía y su número para rastrear (si falla, la guía igual queda creada)
  await sendGuideMessage(o.id).catch((e) => console.error("[envioclick] mensaje de la guía:", (e as Error).message));
  return { tracker: data.tracker, carrier: pretty(r.carrier), cost, sandbox, noteCut: !!note && !n.fits };
}

/** Mensaje del bot al cliente con la guía (PDF) y el número para rastrear el envío */
export async function sendGuideMessage(orderId: string) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { user: { columns: { id: true, name: true, email: true } } } });
  if (!o?.user || !o.ecOrderId) return;
  const { chatConversations } = await import("@/db");
  const { addMessage, createConversation } = await import("./live-chat");
  const [last] = await db.select().from(chatConversations).where(eq(chatConversations.userId, o.user.id))
    .orderBy(desc(chatConversations.lastMessageAt)).limit(1);
  const conv = last ?? (await createConversation(o.user));
  const first = o.user.name.split(" ")[0];
  const n = o.ecTracker || String(o.ecOrderId);
  const carrier = o.carrier || "la transportadora";
  await addMessage(conv.id, "bot",
    (o.ecSandbox ? "🧪 **Guía de prueba: no es un envío real.**\n" : "") +
    `¡Tu pedido **${o.reference}** ya tiene guía de envío, ${first}! 📦\n` +
    `Transportadora: **${carrier}** · N.º de guía: **${n}**\n` +
    `[[pdf:Guía de envío ${n}|/api/orders/${o.id}/guia]]\n` +
    `Con ese número puedes rastrear tu pedido en la página de ${carrier} (sección “Rastrea tu envío”) o aquí en [Mis pedidos](/cuenta/pedidos/${o.id}), donde el estado se actualiza solo.`,
    "Doshi");
}

/** Cotiza la guía de un pedido con otras medidas (no genera nada ni gasta saldo) */
export async function quoteOrderGuide(orderId: string, pkg: Pkg) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o) throw new Error("Pedido no encontrado");
  const dest = o.shipDane ?? daneCode(o.shipCity, o.shipDepartment);
  if (!dest) throw new Error("No se reconoce la ciudad del pedido");
  const s = await getEcSettings();
  const { sender, code } = await origin();
  const rates = await quoteRates({ origin5: code, originAddress: sender.dir, dest5: dest, destAddress: o.shipAddress, contentValue: o.subtotal, pkg, fresh: true });
  // Misma transportadora de la guía actual (o la del checkout) para comparar peras con peras
  const k = (c: string) => c.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const same = o.carrier ? rates.find((r) => k(r.carrier) === k(o.carrier!)) : undefined;
  const r = same ?? pickRate(rates, s, o.shipQuote?.source === "envioclick" ? o.shipQuote : null);
  if (!r) throw new Error("Envíoclick no devolvió tarifas para este destino");
  return { carrier: pretty(r.carrier), cost: rateCost(r), days: r.deliveryDays, kg: billableKg(pkg.weight), current: o.ecCost };
}

/** Cancela la guía actual y genera otra con las medidas nuevas (la transportadora la recoge con la etiqueta nueva) */
export async function redoEcGuide(orderId: string, input: Partial<GuideInput>) {
  await cancelEcGuide(orderId);
  try {
    return await generateEcGuide(orderId, input);
  } catch (e) {
    throw new Error(`La guía anterior se canceló, pero la nueva no se pudo generar: ${(e as Error).message}. Genérala otra vez desde este pedido.`);
  }
}

/** Cancela la guía (Envíoclick devuelve el saldo si aún no fue recogida) */
export async function cancelEcGuide(orderId: string) {
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o?.ecOrderId) throw new Error("El pedido no tiene guía de Envíoclick");
  // Si ya se canceló directamente en Envíoclick (el rastreo dice "Cancelado"), solo se quita de la tienda
  const alreadyCancelled = /cancel/i.test(o.ecStatus ?? "");
  if (!o.ecSandbox && !alreadyCancelled) {
    const d = await ec<{ not_valid_orders: number[] }>("/cancellation/batch/order", { idOrders: [o.ecOrderId] });
    if (d?.not_valid_orders?.includes(o.ecOrderId)) throw new Error("Envíoclick no permite cancelar esta guía (puede que ya la hayan recogido). Pulsa Rastreo: si sale “Cancelado”, vuelve a pulsar Cancelar guía.");
  }
  await db.update(orders).set({ ecOrderId: null, ecTracker: null, ecLabelUrl: null, ecCost: null, ecDetail: null, ecStatus: "Cancelada", ecSandbox: null, trackingNumber: null })
    .where(eq(orders.id, orderId));
}

/* ───────── Rastreo ───────── */

type Track = { status: string; statusDetail?: string; arrivalDate?: string | null; realDeliveryDate?: string | null };

async function applyTrack(id: string, current: string, t: Track) {
  const st = `${t.status ?? ""}`.trim();
  const low = st.toLowerCase();
  const next =
    /entregad/.test(low) && !/no entregad/.test(low) ? "DELIVERED" :
    /(recolectad|transito|tránsito|reparto|ruta|bodega|centro de|despachad|en camino|recibido)/.test(low) && current === "PREPARING" ? "SHIPPED" : null;
  await db.update(orders).set({
    ecStatus: [st, t.statusDetail && t.statusDetail !== st ? t.statusDetail : ""].filter(Boolean).join(" · ").slice(0, 160) || null,
    ecCheckedAt: new Date(),
    ...(next && next !== current && ["PREPARING", "SHIPPED"].includes(current) ? { status: next } : {}),
  }).where(eq(orders.id, id));
}

/** Rastreo de un pedido (botón "Actualizar") */
export async function trackEcOrder(orderId: string) {
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o?.ecOrderId) throw new Error("El pedido no tiene guía de Envíoclick");
  if (o.ecSandbox) { await db.update(orders).set({ ecCheckedAt: new Date() }).where(eq(orders.id, orderId)); return "Guía de prueba (sandbox): no tiene rastreo real"; }
  const t = await ec<Track | string>(`/track-by-orders/${o.ecOrderId}`);
  if (typeof t === "string") throw new Error(t);
  await applyTrack(o.id, o.status, t);
  return t.status;
}

const g = globalThis as unknown as { __ecTrackAt?: number };

/** Actualiza en lote los envíos en curso (máx. cada 20 min; se llama al abrir el panel). */
export async function refreshStaleTracking() {
  if (!ecKeySet() || (g.__ecTrackAt && Date.now() - g.__ecTrackAt < 20 * 60_000)) return;
  g.__ecTrackAt = Date.now();
  try {
    const rows = await db.select({ id: orders.id, ec: orders.ecOrderId, status: orders.status }).from(orders).where(and(
      isNotNull(orders.ecOrderId), eq(orders.ecSandbox, false), inArray(orders.status, ["PREPARING", "SHIPPED"]),
      or(isNull(orders.ecCheckedAt), lt(orders.ecCheckedAt, sql`now() - interval '2 hours'`)),
    )).limit(40);
    if (!rows.length) return;
    const data = await ec<Record<string, Track | string>>("/track-by-orders", { orders: rows.map((r) => r.ec) });
    for (const r of rows) {
      const t = data?.[String(r.ec)];
      if (t && typeof t === "object") await applyTrack(r.id, r.status, t);
    }
  } catch (e) {
    console.error("[envioclick] rastreo en lote:", (e as Error).message);
  }
}

/** Prueba de conexión para el panel: cotiza Girardot → Bogotá */
export async function testConnection() {
  const s = await getEcSettings();
  const pack = s.chargePackaging ? await packagingCost() : 0;
  const o = await origin();
  const rates = await quoteRates({ origin5: o.code, originAddress: o.sender.dir, dest5: "11001", destAddress: "Calle 100 # 15-20", contentValue: 50000, pkg: s, fresh: true });
  return rates.map((r) => ({ carrier: pretty(r.carrier), product: r.product, cost: rateCost(r), price: priceFor(r, s, pack), days: r.deliveryDays })).sort((a, b) => a.cost - b.cost);
}

/* ───────── Envío estimado en la página del producto ───────── */

export type ShipEstimate = { price: number; special: boolean; dims: Dims; kg: number };

/**
 * Cuánto saldría el envío de 1 unidad a Bogotá (referencia). `special` = la categoría tiene empaque propio
 * (ej. pósters en sobre grande), para avisar que el valor depende del tamaño y el empaque.
 * Se guarda 30 min en memoria (y se borra al guardar ajustes o productos).
 */
export function productShipEstimate(productId: string): Promise<ShipEstimate | null> {
  return memo(`shipest:${productId}`, async () => {
    const s = await getEcSettings();
    if (!ecKeySet() || !s.enabled) return null;
    const [p] = await db.select({ price: products.price, categoryId: products.categoryId }).from(products).where(eq(products.id, productId));
    if (!p) return null;
    const ow = await orderWeightKg([{ productId, quantity: 1 }], s);
    const pack = s.chargePackaging ? await packagingCost() : 0;
    const o = await origin();
    const rates = await quoteRates({ origin5: o.code, originAddress: o.sender.dir, dest5: "11001", destAddress: "Centro", contentValue: p.price, pkg: { ...ow.dims, weight: ow.kg } });
    const r = pickRate(rates, s);
    if (!r) return null;
    return { price: priceFor(r, s, pack), special: Boolean(p.categoryId && fullDims(s.catPkgs?.[p.categoryId])), dims: ow.dims, kg: billableKg(ow.kg) };
  }, 30 * 60_000);
}

/* ───────── Cotización para el chatbot ───────── */

type ChatRate = { price: number; carrier: string; days: number };
export type ChatShipQuote =
  | { ok: true; city: string; department: string; std: ChatRate; special: (ChatRate & { name: string }) | null }
  | { ok: false; reason: "city"; options: { city: string; department: string }[] }
  | { ok: false; reason: "off" | "none" | "error" };

/**
 * Lo que le dice el bot al cliente: envío estándar (paquete típico, hasta 1 kg) a esa ciudad y, si hay una
 * categoría con empaque propio (ej. pósters en sobre grande), el valor con ese empaque para mostrar la diferencia.
 * Ambas son cotizaciones reales de Envíoclick; se guardan 30 min por ciudad.
 */
export async function chatShipQuote(city: string, department?: string | null): Promise<ChatShipQuote> {
  const m = findCity(city, department);
  if (!m.ok) return { ok: false, reason: "city", options: m.options };
  const s = await getEcSettings();
  if (!ecKeySet() || !s.enabled) return { ok: false, reason: "off" };
  try {
    return await memo(`chatship:${m.code}`, async (): Promise<ChatShipQuote> => {
      const o = await origin();
      const pack = s.chargePackaging ? await packagingCost() : 0;
      const one = async (pkg: Pkg): Promise<ChatRate | null> => {
        const rates = await quoteRates({ origin5: o.code, originAddress: o.sender.dir, dest5: m.code, destAddress: "Centro", contentValue: 50000, pkg });
        const r = pickRate(rates, s);
        return r ? { price: priceFor(r, s, pack), carrier: pretty(r.carrier), days: r.deliveryDays } : null;
      };
      const std = await one({ length: s.length, width: s.width, height: s.height, weight: 1 });
      if (!std) return { ok: false, reason: "none" };
      // El empaque especial más grande (ej. Posters 64×53×5)
      const vol = (d: Dims) => d.length * d.width * d.height;
      let big: { id: string; d: Dims; g: number } | null = null;
      for (const [id, cp] of Object.entries(s.catPkgs ?? {})) {
        const d = fullDims(cp);
        if (d && (!big || vol(d) > vol(big.d))) big = { id, d, g: cp.weight ?? s.unitWeight };
      }
      let special: (ChatRate & { name: string }) | null = null;
      if (big) {
        const [cat] = await db.select({ name: categories.name }).from(categories).where(eq(categories.id, big.id));
        const r = await one({ ...big.d, weight: (big.g + s.packWeight) / 1000 });
        if (r && cat) special = { ...r, name: cat.name };
      }
      return { ok: true, city: m.city, department: m.department, std, special };
    }, 30 * 60_000);
  } catch (e) {
    console.error("[envioclick] cotización del chat:", (e as Error).message);
    return { ok: false, reason: "error" };
  }
}
