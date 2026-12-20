import { relations, sql } from "drizzle-orm";
import {
  pgTable, text, integer, boolean, timestamp, pgEnum, index, customType, jsonb, bigserial,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());

export const roleEnum = pgEnum("role", ["CUSTOMER", "ADMIN"]);
export const orderStatusEnum = pgEnum("order_status", [
  "PENDING_PAYMENT", // creado, esperando pago en Wompi
  "PAYMENT_REVIEW", // el cliente envió el comprobante de la transferencia: un admin debe verificarlo
  "PAID", // pago aprobado -> por alistar
  "PREPARING", // alistando
  "SHIPPED", // enviado
  "DELIVERED", // entregado
  "CANCELLED", // cancelado o pago rechazado
]);

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("CUSTOMER"),
  disabled: boolean("disabled").notNull().default(false), // cuenta inhabilitada por el admin
  isOwner: boolean("is_owner").notNull().default(false), // admin principal: el único que puede dar o quitar el rol de admin
  theme: text("theme").$type<"light" | "dark" | "system">().notNull().default("system"), // apariencia: claro, oscuro o automático
  phone: text("phone"),
  documentType: text("document_type"),
  documentNumber: text("document_number"),
  address: text("address"),
  city: text("city"),
  department: text("department"),
  country: text("country").default("Colombia"),
  postalCode: text("postal_code"),
  // Consentimiento (Ley 1581 de 2012): cuándo aceptó, qué versión y si quiere promociones
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  privacyAcceptedAt: timestamp("privacy_accepted_at", { withTimezone: true }),
  legalVersion: text("legal_version"),
  marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
  // Sube al cambiar la contraseña: invalida las sesiones abiertas en otros dispositivos
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const categories = pgTable("categories", {
  id: id(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  emoji: text("emoji").default("✨"),
  icon: text("icon"), // ícono elegido por el admin (clave de CATEGORY_ICONS); vacío = automático según el nombre
  showInAll: boolean("show_in_all").notNull().default(true), // sus productos salen en "Todo" (página principal); si no, solo al entrar a la categoría
  position: integer("position").notNull().default(0),
  createdAt: createdAt(),
});

export const products = pgTable(
  "products",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    price: integer("price").notNull(), // COP sin decimales
    compareAt: integer("compare_at"), // "precio antes" para promociones (se muestra tachado); vacío = sin promoción
    cost: integer("cost"), // costo de compra por unidad (solo lo ve el admin; vacío = sin registrar)
    weight: integer("weight"), // peso de 1 unidad en gramos (para cotizar el envío); vacío = peso por defecto
    fragile: boolean("fragile").notNull().default(false), // la guía sale marcada "FRÁGIL"
    stock: integer("stock").notNull().default(0),
    active: boolean("active").notNull().default(true),
    imageUrl: text("image_url"),
    // Tallas separadas por coma (ej. "S, M, L"). Vacío en camisetas = tallas por defecto
    sizes: text("sizes"),
    // Peso por talla en gramos (ej. camisetas: { S: 180, XL: 260 }); la talla sin peso usa "weight"
    sizeWeights: jsonb("size_weights").$type<import("@/lib/extras").SizeWeights>(),
    // Cantidad por talla (ej. { S: 3, M: 5 }); si existe, "stock" es la suma de todas las tallas
    sizeStock: jsonb("size_stock").$type<Record<string, number>>(),
    // Firma / dedicatoria que el cliente puede marcar en el carrito (con recargo opcional)
    extras: jsonb("extras").$type<import("@/lib/extras").ProductExtras>(),
    imageData: bytea("image_data"),
    imageMime: text("image_mime"),
    categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
    // Se llena SOLO (trigger en la base de datos) cuando el stock pasa de 0 a más de 0
    restockedAt: timestamp("restocked_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_category_idx").on(t.categoryId), index("products_name_idx").on(t.name)],
);

/** Galería de fotos del producto (la primera es la portada; se copia también a products.image_data) */
export const productImages = pgTable(
  "product_images",
  {
    id: id(),
    productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    data: bytea("data").notNull(),
    mime: text("mime").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("product_images_product_idx").on(t.productId, t.position)],
);

export type ShipQuote = { carrier: string; product: string; idCarrier: number; idProduct: number; flete: number; insurance: number; days: number; price: number; pack?: number; weightKg?: number; dims?: { length: number; width: number; height: number }; source: "envioclick" | "fijo" };
export type EcDetail = { flete: number; insurance: number; weight: number; length: number; width: number; height: number };

export const orders = pgTable(
  "orders",
  {
    id: id(),
    reference: text("reference").notNull().unique(),
    userId: text("user_id").notNull().references(() => users.id),
    status: orderStatusEnum("status").notNull().default("PENDING_PAYMENT"),
    subtotal: integer("subtotal").notNull(),
    shippingCost: integer("shipping_cost").notNull(),
    discount: integer("discount").notNull().default(0), // descuento por cupón (COP)
    couponCode: text("coupon_code"),
    total: integer("total").notNull(),
    // datos de envío (copia al momento de la compra)
    shipName: text("ship_name").notNull(),
    shipEmail: text("ship_email").notNull(),
    shipPhone: text("ship_phone").notNull(),
    shipDocument: text("ship_document").notNull(),
    shipAddress: text("ship_address").notNull(),
    shipCity: text("ship_city").notNull(),
    shipDepartment: text("ship_department").notNull(),
    shipCountry: text("ship_country").notNull(),
    shipPostalCode: text("ship_postal_code"),
    notes: text("notes"),
    // pago
    wompiTransactionId: text("wompi_transaction_id"),
    paymentStatus: text("payment_status"), // APPROVED, DECLINED, VOIDED, ERROR, PENDING
    paymentMethod: text("payment_method"), // CARD, PSE, NEQUI...
    paidAt: timestamp("paid_at", { withTimezone: true }),
    stockDiscounted: boolean("stock_discounted").notNull().default(false),
    // envío
    carrier: text("carrier"),
    trackingNumber: text("tracking_number"),
    adminNotes: text("admin_notes"),
    // Envíoclick
    shipDane: text("ship_dane"), // código DANE (5 dígitos) de la ciudad de destino
    shipQuote: jsonb("ship_quote").$type<ShipQuote>(), // tarifa elegida en el checkout
    ecOrderId: integer("ec_order_id"), // número de orden en Envíoclick
    ecTracker: text("ec_tracker"), // número de guía de la transportadora
    ecLabelUrl: text("ec_label_url"), // PDF de la etiqueta
    ecCost: integer("ec_cost"), // lo que realmente costó la guía (flete + seguro)
    ecDetail: jsonb("ec_detail").$type<EcDetail>(), // desglose: flete, seguro y paquete con el que se generó
    ecStatus: text("ec_status"), // último estado del rastreo
    ecSandbox: boolean("ec_sandbox"), // guía de prueba (no se cobra ni se recoge)
    ecCheckedAt: timestamp("ec_checked_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("orders_status_idx").on(t.status), index("orders_user_idx").on(t.userId)],
);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  price: integer("price").notNull(),
  quantity: integer("quantity").notNull(),
  size: text("size"),
  firma: boolean("firma").notNull().default(false), // el cliente pidió el producto firmado
  dedicatoria: text("dedicatoria"), // texto de la dedicatoria (null = sin dedicatoria)
  extrasPrice: integer("extras_price").notNull().default(0), // recargo por unidad (ya incluido en "price")
  unitCost: integer("unit_cost"), // costo de compra por unidad al momento de la venta (para la ganancia)
});

/* ───────── Guías de envío ───────── */

export type GuideParty = { nombre: string; doc: string; tel: string; email?: string; dir: string; barrio?: string; ciudad: string; depto: string; pais: string; cp: string };
export type GuidePackage = { peso: string; largo: string; ancho: string; alto: string; piezas: string; contenido: string; valor: string; moneda: string };
export { GUIDE_STATUSES, type GuideStatus } from "@/lib/guide-statuses";
import type { GuideStatus } from "@/lib/guide-statuses";

export const shipments = pgTable(
  "shipments",
  {
    id: id(),
    tracking: text("tracking").notNull().unique(), // PK + AAMMDD + 5 dígitos + dígito de control (Luhn)
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    status: text("status").$type<GuideStatus>().notNull().default("Generada"),
    carrier: text("carrier").notNull().default("Servientrega"),
    service: text("service").notNull().default("ESTÁNDAR"),
    payment: text("payment").$type<"contado" | "contraentrega">().notNull().default("contado"),
    codAmount: integer("cod_amount"), // valor a cobrar en contraentrega
    notes: text("notes"),
    sender: jsonb("sender").$type<GuideParty>().notNull(),
    recipient: jsonb("recipient").$type<GuideParty>().notNull(),
    pkg: jsonb("pkg").$type<GuidePackage>().notNull(),
    autoCreated: boolean("auto_created").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("shipments_order_idx").on(t.orderId), index("shipments_status_idx").on(t.status)],
);

/** Ajustes sencillos clave → valor (remitente fijo de las guías, etc.) */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

/* ───────── Chat de atención (bot + asesor humano) ───────── */

export const CHAT_STATUSES = ["bot", "waiting", "active", "closed"] as const; // bot · esperando asesor · con asesor · cerrado
export type ChatStatus = (typeof CHAT_STATUSES)[number];
export type ChatRole = "user" | "bot" | "admin" | "system";

/* ───────── Visitas (estadísticas propias, anónimas) ─────────
   Un registro por página vista. "visitor" es un id al azar guardado en una cookie del navegador (no identifica a la persona);
   "userId" solo si tiene sesión. Se borran solas a los 90 días. */
export const visits = pgTable(
  "visits",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    visitor: text("visitor").notNull(),
    userId: text("user_id"),
    path: text("path").notNull(),
    kind: text("kind").$type<"page" | "cart">().notNull().default("page"),
    device: text("device").$type<"mobile" | "desktop">().notNull().default("desktop"),
  },
  (t) => [index("visits_at_idx").on(t.at), index("visits_visitor_idx").on(t.visitor), index("visits_user_idx").on(t.userId)],
);

export const chatConversations = pgTable(
  "chat_conversations",
  {
    id: id(),
    token: text("token").notNull(), // secreto que guarda el navegador del cliente para leer su chat
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull().default("Visitante"),
    email: text("email"),
    status: text("status").$type<ChatStatus>().notNull().default("bot"),
    adminId: text("admin_id").references(() => users.id, { onDelete: "set null" }),
    adminName: text("admin_name"),
    handoffAt: timestamp("handoff_at", { withTimezone: true }),
    adminSeenAt: timestamp("admin_seen_at", { withTimezone: true }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index("chat_conv_status_idx").on(t.status), index("chat_conv_last_idx").on(t.lastMessageAt)],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: id(),
    conversationId: text("conversation_id").notNull().references(() => chatConversations.id, { onDelete: "cascade" }),
    role: text("role").$type<ChatRole>().notNull(),
    content: text("content").notNull(),
    authorName: text("author_name"),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6 }).notNull().defaultNow(),
  },
  (t) => [index("chat_msg_conv_idx").on(t.conversationId, t.createdAt)],
);

/* ───────── Chat general (comunidad): solo texto, se borra cada semana ───────── */
export const communityMessages = pgTable(
  "community_messages",
  {
    id: id(),
    author: text("author").notNull(), // nombre que se muestra: "Andrés G." o "Doshi #1234"
    userId: text("user_id"),
    visitor: text("visitor").notNull(), // id anónimo del navegador (para moderar y limitar spam)
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6 }).notNull().defaultNow(),
  },
  (t) => [index("community_created_idx").on(t.createdAt)],
);
/** Bloqueos del chat general (por visitante o cuenta) */
export const communityBans = pgTable("community_bans", {
  key: text("key").primaryKey(), // "v:<visitor>" o "u:<userId>"
  until: timestamp("until", { withTimezone: true }).notNull(),
});

/** Fotos que el cliente envía por el chat (ej. su pedido recibido para publicar en redes). Se borran a los 5 días. */
export const chatPhotos = pgTable(
  "chat_photos",
  {
    id: id(),
    conversationId: text("conversation_id").notNull().references(() => chatConversations.id, { onDelete: "cascade" }),
    mime: text("mime").notNull(),
    data: bytea("data").notNull(),
    size: integer("size").notNull(),
    canPublish: boolean("can_publish").notNull().default(false), // el cliente autorizó publicarla en redes
    createdAt: createdAt(),
  },
  (t) => [index("chat_photos_conv_idx").on(t.conversationId), index("chat_photos_created_idx").on(t.createdAt)],
);

/* ───────── Recuperación de contraseña (código de 6 dígitos por correo) ───────── */

export const passwordResets = pgTable(
  "password_resets",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(), // nunca se guarda el código, solo su huella (HMAC)
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("password_resets_user_idx").on(t.userId)],
);

/* ───────── Comprobantes de transferencia (pago por QR / llave Bre-B) ───────── */

export const paymentProofs = pgTable(
  "payment_proofs",
  {
    id: id(),
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    data: bytea("data").notNull(),
    mime: text("mime").notNull(),
    source: text("source").notNull().default("web"), // web | chat
    status: text("status").notNull().default("pending"), // pending | approved | rejected
    reviewNote: text("review_note"),
    reviewedBy: text("reviewed_by"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("payment_proofs_order_idx").on(t.orderId)],
);

/* ───────── Finanzas: gastos de la tienda ───────── */

export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    date: timestamp("date", { withTimezone: true }).notNull(),
    category: text("category").notNull(),
    description: text("description").notNull().default(""),
    amount: integer("amount").notNull(), // COP
    createdAt: createdAt(),
  },
  (t) => [index("expenses_date_idx").on(t.date)],
);

/* ───────── Comprobantes de compra (uno por pedido pagado) ───────── */

export type InvoiceData = {
  reference: string;
  customer: { name: string; document: string; email: string; phone: string };
  address: { line: string; city: string; department: string; country: string; postalCode: string | null };
  items: { name: string; size: string | null; quantity: number; price: number }[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  shipping: number;
  total: number;
  payment: { method: string | null; transactionId: string | null; paidAt: string | null };
  seller: { name: string; legalId: string; city?: string; taxNote: string; email: string; site: string };
};

export const invoices = pgTable("invoices", {
  id: id(),
  seq: integer("seq").notNull().unique().default(sql`nextval('invoice_seq')`), // consecutivo
  number: text("number").notNull().unique(), // ej: DS-2026-000001
  orderId: text("order_id").notNull().unique().references(() => orders.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<InvoiceData>().notNull(), // copia de los datos al momento del pago (no cambia después)
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }), // cuándo se envió por el chat
});

/* ───────── Marketing: cupones y agente publicitario ───────── */

export const coupons = pgTable("coupons", {
  id: id(),
  code: text("code").notNull().unique(), // en MAYÚSCULAS, ej: DOSHI10
  type: text("type").$type<"percent" | "fixed">().notNull(), // % o valor fijo en COP
  value: integer("value").notNull(),
  minSubtotal: integer("min_subtotal").notNull().default(0),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }), // solo aplica a esa categoría (opcional)
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  maxUses: integer("max_uses"),
  uses: integer("uses").notNull().default(0), // pedidos PAGADOS que lo usaron
  active: boolean("active").notNull().default(true),
  description: text("description"),
  createdBy: text("created_by"), // "agente" o nombre del admin
  createdAt: createdAt(),
});

export const agentConversations = pgTable("agent_conversations", {
  id: id(),
  adminId: text("admin_id").references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull().default("Nueva conversación"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type AgentAttachment = { kind: "action"; id: string } | { kind: "image"; spec: Record<string, unknown> };
export const agentMessages = pgTable(
  "agent_messages",
  {
    id: id(),
    conversationId: text("conversation_id").notNull().references(() => agentConversations.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    agent: text("agent"), // qué especialista respondió
    attachments: jsonb("attachments").$type<AgentAttachment[]>().notNull().default([]),
    runId: text("run_id"),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6 }).notNull().defaultNow(),
  },
  (t) => [index("agent_msg_conv_idx").on(t.conversationId, t.createdAt)],
);

/** Acciones que el agente PROPONE y el admin debe confirmar (crear cupón, cambiar barra de promo…) */
export const agentActions = pgTable("agent_actions", {
  id: id(),
  conversationId: text("conversation_id").references(() => agentConversations.id, { onDelete: "set null" }),
  type: text("type").notNull(), // create_coupon | set_promo_bar | disable_coupon
  payload: jsonb("payload").notNull(),
  summary: text("summary").notNull(),
  status: text("status").$type<"pending" | "done" | "discarded" | "failed">().notNull().default("pending"),
  result: text("result"),
  createdAt: createdAt(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});

/** Registro paso a paso de cada ejecución del agente (equivalente a "traces") */
export const agentRuns = pgTable(
  "agent_runs",
  {
    id: id(),
    conversationId: text("conversation_id").references(() => agentConversations.id, { onDelete: "set null" }),
    adminName: text("admin_name"),
    input: text("input").notNull(),
    agent: text("agent"),
    route: text("route"), // por qué el coordinador eligió ese agente
    status: text("status").$type<"ok" | "error" | "blocked">().notNull().default("ok"),
    error: text("error"),
    steps: jsonb("steps").$type<{ t: number; kind: string; name?: string; data?: unknown }[]>().notNull().default([]),
    llmCalls: integer("llm_calls").notNull().default(0),
    ms: integer("ms").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("agent_runs_created_idx").on(t.createdAt)],
);

/** Celulares/computadores de administradores que aceptaron recibir notificaciones (Web Push) */
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  lastStatus: text("last_status"), // respuesta del servicio push del navegador al último envío (201 = aceptada)
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
  lastAckAt: timestamp("last_ack_at", { withTimezone: true }), // el celular confirmó que recibió la notificación
  createdAt: createdAt(),
});

export const chatConversationsRelations = relations(chatConversations, ({ many, one }) => ({
  messages: many(chatMessages),
  user: one(users, { fields: [chatConversations.userId], references: [users.id] }),
}));
export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  conversation: one(chatConversations, { fields: [chatMessages.conversationId], references: [chatConversations.id] }),
}));

export const usersRelations = relations(users, ({ many }) => ({ orders: many(orders) }));
export const categoriesRelations = relations(categories, ({ many }) => ({ products: many(products) }));
export const productsRelations = relations(products, ({ one }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
}));
export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  proofs: many(paymentProofs),
  invoice: one(invoices, { fields: [orders.id], references: [invoices.orderId] }),
  items: many(orderItems),
  shipments: many(shipments),
}));
export const shipmentsRelations = relations(shipments, ({ one }) => ({
  order: one(orders, { fields: [shipments.orderId], references: [orders.id] }),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));

export type User = typeof users.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Shipment = typeof shipments.$inferSelect;
export type Coupon = typeof coupons.$inferSelect;
export type ChatConversation = typeof chatConversations.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];

export { sql };
export const invoicesRelations = relations(invoices, ({ one }) => ({
  order: one(orders, { fields: [invoices.orderId], references: [orders.id] }),
}));
export const paymentProofsRelations = relations(paymentProofs, ({ one }) => ({
  order: one(orders, { fields: [paymentProofs.orderId], references: [orders.id] }),
}));
