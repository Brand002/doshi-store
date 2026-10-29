// Crea el usuario administrador y datos de ejemplo (categorías + productos Doshi).
// Uso: npm run db:seed   (se puede correr varias veces, no duplica)
import "dotenv/config";
import pg from "pg";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

const url = process.env.DATABASE_URL || "pglite:./.data";
let client;
if (url.startsWith("pglite:")) {
  const { PGlite } = await import("@electric-sql/pglite");
  const lite = new PGlite(url.slice("pglite:".length));
  client = { query: (q, p) => lite.query(q, p).then((r) => ({ rows: r.rows, rowCount: r.affectedRows ?? r.rows.length })), end: () => lite.close() };
} else {
  client = new pg.Client({ connectionString: url, ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined });
  await client.connect();
}

// Supabase expone el esquema "public" por su API REST. Activamos RLS sin políticas para que
// nadie pueda leer las tablas por esa vía; la app se conecta como dueño de las tablas y no se ve afectada.
if (!url.startsWith("pglite:")) {
  for (const t of ["users", "categories", "products", "orders", "order_items"]) {
    await client.query(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`);
  }
  console.log("✔ RLS activado (tablas protegidas de la API pública de Supabase)");
}

// Trigger que marca cuándo un producto agotado vuelve a tener stock (para el carrusel de novedades)
await client.query(`CREATE OR REPLACE FUNCTION public.products_track_restock() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $fn$
BEGIN
  IF NEW.stock > 0 AND COALESCE(OLD.stock, 0) <= 0 THEN
    NEW.restocked_at := now();
  END IF;
  RETURN NEW;
END
$fn$`);
await client.query(`DROP TRIGGER IF EXISTS products_restock ON public.products`);
await client.query(`CREATE TRIGGER products_restock BEFORE UPDATE OF stock ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_track_restock()`);
console.log("✔ Trigger de reposición de stock listo");

const adminEmail = (process.env.ADMIN_EMAIL || "admin@doshi.co").toLowerCase();
const adminPass = process.env.ADMIN_PASSWORD || "Admin123*";
const hash = await bcrypt.hash(adminPass, 10);

await client.query(
  `INSERT INTO users (id, name, email, password_hash, role, is_owner)
   VALUES ($1, 'Administrador', $2, $3, 'ADMIN', true)
   ON CONFLICT (email) DO UPDATE SET role = 'ADMIN', is_owner = true, password_hash = EXCLUDED.password_hash`,
  [randomUUID(), adminEmail, hash],
);
console.log(`✔ Admin listo: ${adminEmail}`);

const cats = [
  ["Mugs", "mugs", "☕"],
  ["Camisetas", "camisetas", "👕"],
  ["Pines", "pines", "📌"],
  ["Botones", "botones", "🔘"],
  ["Llaveros", "llaveros", "🔑"],
  ["Stickers", "stickers", "🌟"],
  ["Posters", "posters", "🖼️"],
  ["Postales", "postales", "💌"],
];

const catIds = {};
for (const [i, [name, slug, emoji]] of cats.entries()) {
  const r = await client.query(
    `INSERT INTO categories (id, name, slug, emoji, position) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
    [randomUUID(), name, slug, emoji, i],
  );
  catIds[slug] = r.rows[0].id;
}
console.log(`✔ ${cats.length} categorías`);

const prods = [
  ["Mug Doshi Clásico", "mugs", 35000, 20, "Mug de cerámica de 11 oz con Doshi saludando. Apto para microondas y lavavajillas."],
  ["Mug Doshi Dormilón", "mugs", 38000, 15, "Mug de 11 oz con Doshi durmiendo sobre una nube morada."],
  ["Camiseta Doshi Oversize", "camisetas", 65000, 25, "Camiseta oversize 100% algodón, estampado frontal de Doshi. Tallas S a XL."],
  ["Camiseta Tamadoshi", "camisetas", 59000, 18, "Camiseta clásica con el Tamadoshi pixel art."],
  ["Pin Esmaltado Doshi", "pines", 15000, 50, "Pin metálico esmaltado de 3 cm con broche de goma."],
  ["Pin Doshi Corazón", "pines", 15000, 40, "Pin esmaltado de Doshi abrazando un corazón."],
  ["Set de Botones x4", "botones", 12000, 60, "Cuatro botones de 3.8 cm con diferentes caras de Doshi."],
  ["Llavero Acrílico Doshi", "llaveros", 14000, 45, "Llavero acrílico doble cara de 5 cm."],
  ["Llavero Peluche Mini", "llaveros", 28000, 12, "Mini peluche de Doshi con argolla para llaves o morral."],
  ["Pack Stickers Kawaii x10", "stickers", 10000, 100, "10 stickers vinilo resistentes al agua."],
  ["Sticker Holográfico", "stickers", 4000, 120, "Sticker holográfico de Doshi, 7 cm."],
  ["Poster Doshi Galaxia A3", "posters", 25000, 30, "Poster A3 en papel propalcote 200 g."],
  ["Set de Postales x5", "postales", 15000, 40, "Cinco postales ilustradas tamaño 10x15 cm."],
];

let n = 0;
for (const [name, cat, price, stock, desc] of prods) {
  const slug = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const r = await client.query(
    `INSERT INTO products (id, name, slug, description, price, stock, category_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (slug) DO NOTHING`,
    [randomUUID(), name, slug, desc, price, stock, catIds[cat]],
  );
  n += r.rowCount;
}
console.log(`✔ ${n} productos nuevos`);
await client.end();
