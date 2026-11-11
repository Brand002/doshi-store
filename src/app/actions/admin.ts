"use server";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, categories, products, orders, orderItems, users, orderStatusEnum, type OrderStatus } from "@/db";
import { sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/utils";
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
  revalidatePath("/", "layout");
}

/* ───────────── Productos ───────────── */

const productSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio"),
  description: z.string().trim().default(""),
  price: z.coerce.number().int("El precio debe ser un número entero").min(0, "Precio inválido"),
  stock: z.coerce.number().int().min(0, "Stock inválido"),
  categoryId: z.string().optional(),
  imageUrl: z.string().trim().url("URL de imagen inválida").optional().or(z.literal("")),
});

export async function saveProductAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = productSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const id = (fd.get("id") as string) || undefined;
  const d = parsed.data;

  const values: Partial<typeof products.$inferInsert> = {
    name: d.name,
    description: d.description,
    price: d.price,
    stock: d.stock,
    active: fd.get("active") === "on",
    categoryId: d.categoryId || null,
    imageUrl: d.imageUrl || null,
    slug: await uniqueSlug(products, slugify(d.name), id),
  };

  const file = fd.get("image") as File | null;
  if (file && file.size > 0) {
    if (!file.type.startsWith("image/")) return { error: "El archivo debe ser una imagen" };
    if (file.size > 3 * 1024 * 1024) return { error: "La imagen no puede pesar más de 3 MB" };
    values.imageData = Buffer.from(await file.arrayBuffer());
    values.imageMime = file.type;
  } else if (fd.get("removeImage") === "on") {
    values.imageData = null;
    values.imageMime = null;
  }

  if (id) await db.update(products).set(values).where(eq(products.id, id));
  else await db.insert(products).values(values as typeof products.$inferInsert);

  refresh();
  redirect("/admin/productos?ok=1");
}

export async function deleteProductAction(fd: FormData) {
  await requireAdmin();
  await db.delete(products).where(eq(products.id, String(fd.get("id"))));
  refresh();
  redirect("/admin/productos");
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
  if (id) await db.update(categories).set({ name, emoji, position, slug }).where(eq(categories.id, id));
  else await db.insert(categories).values({ name, emoji, position, slug });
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
  for (const it of items) {
    if (!it.productId) continue;
    await trx.update(products)
      .set({ stock: sql`GREATEST(${products.stock} + ${sign * it.quantity}, 0)` })
      .where(eq(products.id, it.productId));
  }
}

/**
 * Cambia el estado de un pedido manteniendo el inventario coherente:
 *  - Al CANCELAR un pedido que ya había descontado stock, las unidades vuelven al inventario.
 *  - Si un pedido cancelado y pagado se reactiva, se vuelve a descontar.
 */
async function changeStatus(id: string, status: OrderStatus, extra: Partial<typeof orders.$inferInsert> = {}) {
  await db.transaction(async (trx) => {
    const [o] = await trx.select().from(orders).where(eq(orders.id, id));
    if (!o) return;
    let stockDiscounted = o.stockDiscounted;
    if (status === "CANCELLED" && o.stockDiscounted) {
      await adjustStock(trx, id, 1);
      stockDiscounted = false;
    } else if (status !== "CANCELLED" && status !== "PENDING_PAYMENT" && !o.stockDiscounted && o.paymentStatus === "APPROVED") {
      await adjustStock(trx, id, -1);
      stockDiscounted = true;
    }
    await trx.update(orders).set({ ...extra, status, stockDiscounted }).where(eq(orders.id, id));
  });
  // Al alistar o enviar un pedido se genera su guía automáticamente (si aún no tiene)
  if (status === "PREPARING" || status === "SHIPPED") {
    try { await ensureShipmentForOrder(id); } catch (e) { console.error("[guías] no se pudo crear la guía automática", e); }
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
  revalidatePath("/", "layout");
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
  revalidatePath("/", "layout");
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
