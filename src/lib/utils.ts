export const formatCOP = (n: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const formatDate = (d: Date | string) =>
  new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(d));

export function productImage(p: { id: string; imageUrl: string | null; imageMime?: string | null; updatedAt?: Date }) {
  if (p.imageMime) return `/api/images/${p.id}?v=${p.updatedAt ? new Date(p.updatedAt).getTime() : 0}`;
  return p.imageUrl || null;
}

export const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Pendiente de pago",
  PAYMENT_REVIEW: "Pago en revisión",
  PAID: "Pagado · por alistar",
  PREPARING: "Alistando",
  SHIPPED: "Enviado",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};

export const STATUS_COLOR: Record<string, string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-800",
  PAYMENT_REVIEW: "bg-sky-100 text-sky-800",
  PAID: "bg-emerald-100 text-emerald-800",
  PREPARING: "bg-sky-100 text-sky-800",
  SHIPPED: "bg-doshi-100 text-doshi-800",
  DELIVERED: "bg-gray-200 text-gray-800",
  CANCELLED: "bg-red-100 text-red-700",
};

export function shippingFor(subtotal: number) {
  const cost = Number(process.env.SHIPPING_COST ?? 12000);
  const free = Number(process.env.FREE_SHIPPING_FROM ?? 0);
  if (subtotal === 0) return 0;
  return free > 0 && subtotal >= free ? 0 : cost;
}

/** Con estas unidades o menos (y más de 0) el producto muestra "¡Últimas unidades!" */
export const LOW_STOCK = 7;
export const isLowStock = (stock: number) => stock > 0 && stock <= LOW_STOCK;

/** Lista de productos del panel a la que volver después de guardar (solo rutas propias: nada de URLs externas) */
export function safeProductsBack(v: unknown): string | null {
  const s = typeof v === "string" ? v : "";
  return /^\/admin\/productos(\?[\w=&%.+-]*)?$/.test(s) ? s : null;
}
