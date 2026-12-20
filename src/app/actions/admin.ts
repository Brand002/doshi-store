"use server";
import { readUpload } from "@/lib/upload-server";
import { invalidateMemo } from "@/lib/memo";
import { parseSizes } from "@/lib/sizes";
import { moveStock } from "@/lib/stock";
import { isCategoryIconKey } from "@/components/icons";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, categories, products, productImages, orders, orderItems, users, orderStatusEnum, type OrderStatus } from "@/db";
import { sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { sniffImage } from "@/lib/security";
import { slugify, safeProductsBack } from "@/lib/utils";
import { ensureShipmentForOrder } from "@/lib/shipments";

export type FormState = { error?: string; ok?: string } | undefined;

async function uniqueSlug(table: typeof products | typeof categories, base: string, excludeId?: string) {
  let slug = base || "item";
  for (let i = 2; ; i++) {
    const [hit] = await db.select({ id: table.id }).from(table)
      .where(and(eq(table.slug, slug), excludeId ? ne(table.id, excludeId) : undefined));
    if (!hit) return slug;
    slug = `${base}-${i}`;
  }
}

function refresh() {
  invalidateMemo(); revalidatePath("/", "layout");
}

/* ───────────── Productos ───────────── */

const productSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio"),
  description: z.string().trim().default(""),
  price: z.coerce.number().int("El precio debe ser un número entero").min(0, "Precio inválido"),
  stock: z.coerce.number().int().min(0, "Stock inválido"),
  categoryId: z.string().optional(),
  imageUrl: z.string().trim().url("URL de imagen inválida").optional().or(z.literal("")),
  sizes: z.string().trim().max(120).optional(),
});

export async function saveProductAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = productSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const id = (fd.get("id") as string) || undefined;
  const d = parsed.data;
  const costRaw = String(fd.get("cost") ?? "").trim();
  const cost = costRaw === "" ? null : Math.round(Number(costRaw));
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) return { error: "Costo de compra inválido" };
  // Promoción: precio antes (tachado). Vacío = sin promoción; si se llena debe ser mayor que el precio
  const caRaw = String(fd.get("compareAt") ?? "").trim().replace(/[.\s$]/g, "");
  const compareAt = caRaw === "" ? null : Math.round(Number(caRaw));
  if (compareAt !== null && (!Number.isFinite(compareAt) || compareAt <= d.price)) return { error: "El “precio antes” debe ser mayor que el precio actual (o déjalo vacío si no hay promoción)" };
  const weightRaw = String(fd.get("weight") ?? "").trim().replace(",", ".");
  const weight = weightRaw === "" ? null : Math.round(Number(weightRaw));
  if (weight !== null && (!Number.isFinite(weight) || weight < 1 || weight > 50000)) return { error: "Peso inválido: escríbelo en gramos (ej. 350)" };

  // Firma / dedicatoria: visible o no, y recargo (vacío = gratis)
  const extraOpt = (k: "firma" | "dedica") => {
    const raw = String(fd.get(`${k}_price`) ?? "").trim().replace(/[.\s$]/g, "");
    const price = raw === "" ? null : Math.round(Number(raw));
    return { on: fd.get(`${k}_on`) === "on", price: price !== null && Number.isFinite(price) && price > 0 ? price : null };
  };
  const firmaOpt = extraOpt("firma"), dedicaOpt = extraOpt("dedica");
  // Peso por talla (gramos): campos "sw_<TALLA>"
  const sizeWeights: Record<string, number> = {};
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("sw_") || typeof v !== "string" || !v.trim()) continue;
    const g = Math.round(Number(v.trim().replace(",", ".")));
    const size = k.slice(3).toUpperCase().slice(0, 10);
    if (!Number.isFinite(g) || g < 1 || g > 50000) return { error: `Peso inválido para la talla ${size}: escríbelo en gramos (ej. 220)` };
    sizeWeights[size] = g;
  }

  // Cantidad por talla: campos "ss_<TALLA>" (vacío = 0). Si se activa, el stock total es la suma
  let sizeStock: Record<string, number> | null = null;
  if (fd.get("size_stock_on") === "on") {
    sizeStock = {};
    const allowed = new Set(String(fd.get("size_list") ?? "").split(",").map((x) => x.trim().toUpperCase()).filter(Boolean));
    for (const size of allowed) {
      const raw = String(fd.get(`ss_${size}`) ?? "").trim();
      const n = raw === "" ? 0 : Math.round(Number(raw));
      if (!Number.isFinite(n) || n < 0 || n > 100000) return { error: `Cantidad inválida para la talla ${size}` };
      sizeStock[size.slice(0, 10)] = n;
    }
    if (!Object.keys(sizeStock).length) sizeStock = null;
  }

  const values: Partial<typeof products.$inferInsert> = {
    name: d.name,
    description: d.description,
    price: d.price,
    compareAt,
    cost,
    weight,
    fragile: fd.get("fragile") === "on",
    extras: firmaOpt.on || dedicaOpt.on || firmaOpt.price || dedicaOpt.price ? { firma: firmaOpt, dedica: dedicaOpt } : null,
    sizeWeights: Object.keys(sizeWeights).length ? sizeWeights : null,
    sizeStock,
    stock: sizeStock ? Object.values(sizeStock).reduce((a, n) => a + n, 0) : d.stock,
    active: fd.get("active") === "on",
    categoryId: d.categoryId || null,
    imageUrl: d.imageUrl || null,
    sizes: parseSizes(d.sizes).join(", ") || null,
    slug: await uniqueSlug(products, slugify(d.name), id),
  };

  // Galería: el formulario manda el orden final ("gallery") y las fotos nuevas ya recortadas en el navegador
  type Item = { kind: "existing"; id: string } | { kind: "new"; field: string } | { kind: "legacy" };
  let gallery: Item[] = [];
  try { gallery = JSON.parse(String(fd.get("gallery") || "[]")); } catch { return { error: "No se pudo leer la galería de fotos" }; }
  if (!Array.isArray(gallery)) gallery = [];
  gallery = gallery.filter((g): g is Item => !!g && typeof g === "object" && (
    (g.kind === "existing" && typeof (g as { id?: unknown }).id === "string") ||
    (g.kind === "new" && typeof (g as { field?: unknown }).field === "string" && /^foto_\d{1,2}$/.test((g as { field: string }).field)) ||
    g.kind === "legacy"));
  if (gallery.length > 8) return { error: "Máximo 8 fotos por producto" };
  const newFiles = new Map<string, { data: Buffer; mime: string }>();
  for (const it of gallery) {
    if (it.kind !== "new") continue;
    const f = await readUpload(fd.get(it.field));
    if (!f) return { error: "Una de las fotos no llegó, intenta de nuevo" };
    if (f.size > 8 * 1024 * 1024) return { error: "Cada foto o GIF puede pesar máximo 8 MB" };
    const data = f.data;
    // Seguridad: se revisa el contenido real del archivo (no solo su nombre o tipo). Solo JPG, PNG, WEBP o GIF; nunca SVG ni HTML.
    const mime = sniffImage(data);
    if (!mime) return { error: "Formato no permitido: sube fotos JPG, PNG, WEBP o GIF" };
    if (mime !== "image/gif" && data.length > 8 * 1024 * 1024) return { error: "Cada foto puede pesar máximo 8 MB" };
    newFiles.set(it.field, { data, mime });
  }

  const productId = await db.transaction(async (trx) => {
    let pid = id;
    let legacy: { data: Buffer | null; mime: string | null } = { data: null, mime: null };
    if (pid) {
      const [cur] = await trx.select({ data: products.imageData, mime: products.imageMime }).from(products).where(eq(products.id, pid));
      legacy = { data: cur?.data ?? null, mime: cur?.mime ?? null };
      await trx.update(products).set(values).where(eq(products.id, pid));
    } else {
      const [created] = await trx.insert(products).values(values as typeof products.$inferInsert).returning({ id: products.id });
      pid = created.id;
    }
    const existing = await trx.select({ id: productImages.id }).from(productImages).where(eq(productImages.productId, pid!));
    const keep = new Set(gallery.filter((g) => g.kind === "existing").map((g) => (g as { id: string }).id));
    for (const e of existing) if (!keep.has(e.id)) await trx.delete(productImages).where(eq(productImages.id, e.id));

    let cover: { data: Buffer; mime: string } | null = null;
    for (const [i, it] of gallery.entries()) {
      if (it.kind === "existing") {
        if (!existing.some((e) => e.id === it.id)) continue;
        const [row] = await trx.update(productImages).set({ position: i }).where(and(eq(productImages.id, it.id), eq(productImages.productId, pid!))).returning();
        if (i === 0 && row) cover = { data: row.data, mime: row.mime };
      } else {
        const src = it.kind === "new" ? newFiles.get(it.field) : legacy.data && legacy.mime ? { data: legacy.data, mime: legacy.mime } : null;
        if (!src) continue;
        await trx.insert(productImages).values({ productId: pid!, position: i, data: src.data, mime: src.mime });
        if (i === 0) cover = src;
      }
    }
    // La primera foto es la portada (listados, carrusel, agente…)
    await trx.update(products).set({ imageData: cover?.data ?? null, imageMime: cover?.mime ?? null, updatedAt: new Date() }).where(eq(products.id, pid!));
    return pid!;
  });
  // Volver a la lista de donde se vino (ej. Botones); si no se sabe, a la categoría del producto
  const back = safeProductsBack(fd.get("volver"));
  const target = back ?? (values.categoryId ? `/admin/productos?categoria=${values.categoryId}` : "/admin/productos");
  void productId;

  refresh();
  redirect(`${target}${target.includes("?") ? "&" : "?"}ok=1`);
}

export async function deleteProductAction(fd: FormData) {
  await requireAdmin();
  const [del] = await db.delete(products).where(eq(products.id, String(fd.get("id")))).returning({ categoryId: products.categoryId });
  refresh();
  redirect(safeProductsBack(fd.get("volver")) ?? (del?.categoryId ? `/admin/productos?categoria=${del.categoryId}` : "/admin/productos"));
}

export async function toggleProductAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const [p] = await db.select({ active: products.active }).from(products).where(eq(products.id, id));
  if (p) await db.update(products).set({ active: !p.active }).where(eq(products.id, id));
  refresh();
}

/* ───────────── Categorías ───────────── */

export async function saveCategoryAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = String(fd.get("name") || "").trim();
  const emoji = String(fd.get("emoji") || "").trim() || "✨";
  const position = Number(fd.get("position") || 0) || 0;
  const id = (fd.get("id") as string) || undefined;
  if (name.length < 2) return { error: "El nombre de la categoría es obligatorio" };

  const [dup] = await db.select({ id: categories.id }).from(categories)
    .where(and(eq(categories.name, name), id ? ne(categories.id, id) : undefined));
  if (dup) return { error: "Ya existe una categoría con ese nombre" };

  const slug = await uniqueSlug(categories, slugify(name), id);
  // Ícono elegido de la lista; vacío = automático según el nombre
  const rawIcon = String(fd.get("icon") ?? "");
  const icon = isCategoryIconKey(rawIcon) ? rawIcon : null;
  // El emoji ya no se edita: al editar no se toca
  // "Mostrar en Todo": casilla del formulario (si el formulario no la trae, no se toca)
  const show = fd.has("showInAllField") ? { showInAll: fd.get("showInAll") === "on" } : {};
  if (id) await db.update(categories).set({ name, position, slug, icon, ...show, ...(fd.get("emoji") ? { emoji } : {}) }).where(eq(categories.id, id));
  else await db.insert(categories).values({ name, emoji, position, slug, icon, ...show });
  refresh();
  return { ok: id ? "Categoría actualizada ✔" : "Categoría creada ✔" };
}

export async function deleteCategoryAction(fd: FormData) {
  await requireAdmin();
  // Los productos de esta categoría quedan "Sin categoría" (no se borran)
  await db.delete(categories).where(eq(categories.id, String(fd.get("id"))));
  refresh();
}

/* ───────────── Pedidos ───────────── */

type Trx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Suma (sign=1) o resta (sign=-1) al inventario las unidades de un pedido. */
async function adjustStock(trx: Trx, orderId: string, sign: 1 | -1) {
  const items = await trx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  await moveStock(trx, items, sign);
}

/**
 * Cambia el estado de un pedido manteniendo el inventario coherente:
 *  - Al CANCELAR un pedido que ya había descontado stock, las unidades vuelven al inventario.
 *  - Si un pedido cancelado y pagado se reactiva, se vuelve a descontar.
 */
async function changeStatus(id: string, status: OrderStatus, extra: Partial<typeof orders.$inferInsert> = {}) {
  let confirmedByHand = false;
  await db.transaction(async (trx) => {
    const [o] = await trx.select().from(orders).where(eq(orders.id, id));
    if (!o) return;
    // Pasar a mano un pedido a Pagado/Alistando/Enviado/Entregado = el admin confirma el pago.
    // Se guarda la fecha de pago (Finanzas cuenta los pedidos por esa fecha) y queda como pago confirmado por la tienda.
    const paidStatus = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"].includes(status);
    const manualPay: Partial<typeof orders.$inferInsert> = paidStatus && !o.paidAt
      ? { paidAt: new Date(), paymentStatus: "APPROVED", paymentMethod: o.paymentMethod ?? "MANUAL" }
      : {};
    confirmedByHand = Boolean(manualPay.paidAt);
    const approved = o.paymentStatus === "APPROVED" || confirmedByHand;
    let stockDiscounted = o.stockDiscounted;
    if (status === "CANCELLED" && o.stockDiscounted) {
      await adjustStock(trx, id, 1);
      stockDiscounted = false;
    } else if (status !== "CANCELLED" && status !== "PENDING_PAYMENT" && status !== "PAYMENT_REVIEW" && !o.stockDiscounted && approved) {
      await adjustStock(trx, id, -1);
      stockDiscounted = true;
    }
    await trx.update(orders).set({ ...extra, ...manualPay, status, stockDiscounted }).where(eq(orders.id, id));
  });
  // Pago confirmado a mano: el cliente recibe su comprobante por el chat, igual que con un pago aprobado
  if (confirmedByHand) {
    const { issueAndSendInvoice } = await import("@/lib/invoices");
    await issueAndSendInvoice(id).catch((e) => console.error("[comprobante] pago confirmado a mano:", e));
  }
  // Al alistar o enviar un pedido se genera su guía automáticamente (si aún no tiene):
  // con Envíoclick activo, la guía real (solo si está marcada la opción); si no, la guía manual.
  if (status === "PREPARING" || status === "SHIPPED") {
    const { ecKeySet, getEcSettings, generateEcGuide } = await import("@/lib/envioclick");
    const ec = ecKeySet() ? await getEcSettings() : null;
    if (ec?.enabled) {
      if (ec.autoGuide && status === "PREPARING") {
        try { await generateEcGuide(id); } catch (e) { console.error("[envioclick] guía automática:", (e as Error).message); }
      }
    } else {
      try { await ensureShipmentForOrder(id); } catch (e) { console.error("[guías] no se pudo crear la guía automática", e); }
    }
  }
}

export async function updateOrderAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(fd.get("id"));
  const status = z.enum(orderStatusEnum.enumValues).safeParse(fd.get("status"));
  if (!status.success) return { error: "Estado inválido" };
  await changeStatus(id, status.data, {
    carrier: String(fd.get("carrier") || "") || null,
    trackingNumber: String(fd.get("trackingNumber") || "") || null,
    adminNotes: String(fd.get("adminNotes") || "") || null,
  });
  revalidatePath("/admin", "layout");
  return { ok: "Pedido actualizado ✔" };
}

export async function quickStatusAction(fd: FormData) {
  await requireAdmin();
  const status = z.enum(orderStatusEnum.enumValues).parse(fd.get("status"));
  await changeStatus(String(fd.get("id")), status);
  revalidatePath("/admin", "layout");
  invalidateMemo(); revalidatePath("/", "layout");
}

export async function deleteOrderAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  await db.transaction(async (trx) => {
    const [o] = await trx.select().from(orders).where(eq(orders.id, id));
    if (!o) return;
    // Si el pedido no se había despachado, sus unidades vuelven al inventario
    if (o.stockDiscounted && o.status !== "SHIPPED" && o.status !== "DELIVERED") await adjustStock(trx, id, 1);
    await trx.delete(orders).where(eq(orders.id, id)); // los productos del pedido se borran en cascada
  });
  revalidatePath("/admin", "layout");
  invalidateMemo(); revalidatePath("/", "layout");
  if (fd.get("redirect")) redirect("/admin/pedidos?eliminado=1");
}

/* ───────────── Clientes ───────────── */

export async function setRoleAction(fd: FormData) {
  const me = await requireAdmin();
  // Solo el admin principal puede dar o quitar el rol de administrador
  if (!me.isOwner) return;
  const id = String(fd.get("id"));
  if (id === me.id) return; // no quitarse el admin a sí mismo
  const role = fd.get("role") === "ADMIN" ? "ADMIN" : "CUSTOMER";
  await db.update(users).set({ role }).where(and(eq(users.id, id), eq(users.isOwner, false)));
  revalidatePath("/admin/clientes");
}

export async function toggleUserDisabledAction(fd: FormData) {
  const me = await requireAdmin();
  const id = String(fd.get("id"));
  if (id === me.id) return; // no inhabilitarse a sí mismo
  const [target] = await db.select({ role: users.role, isOwner: users.isOwner }).from(users).where(eq(users.id, id));
  if (!target || target.isOwner) return; // nadie puede inhabilitar al admin principal
  if (target.role === "ADMIN" && !me.isOwner) return; // solo el principal puede inhabilitar a otros admins
  await db.update(users).set({ disabled: fd.get("disabled") === "true" }).where(eq(users.id, id));
  revalidatePath("/admin/clientes");
}
