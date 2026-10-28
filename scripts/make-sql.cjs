// Genera supabase-setup.sql (tablas + RLS + datos iniciales) para pegar en el SQL Editor de Supabase.
const fs = require("fs"), bcrypt = require("bcryptjs"), { randomUUID } = require("crypto");
const q = (v) => (typeof v === "number" ? v : `'${String(v).replace(/'/g, "''")}'`);
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
let out = "-- Doshi Store: tablas + seguridad + datos iniciales. Ejecutar UNA vez en Supabase > SQL Editor.\n";
for (const f of fs.readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) out += fs.readFileSync(`drizzle/${f}`, "utf8").replace(/--> statement-breakpoint\n?/g, "\n") + "\n";
for (const t of ["users", "categories", "products", "orders", "order_items"]) out += `ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY;\n`;
out += `\nINSERT INTO users (id,name,email,password_hash,role,is_owner) VALUES (${q(randomUUID())},'Administrador','admin@doshi.co',${q(bcrypt.hashSync("Admin123*", 10))},'ADMIN',true) ON CONFLICT (email) DO NOTHING;\n`;
const cats = [["Mugs","mugs","☕"],["Camisetas","camisetas","👕"],["Pines","pines","📌"],["Botones","botones","🔘"],["Llaveros","llaveros","🔑"],["Stickers","stickers","🌟"],["Posters","posters","🖼️"],["Postales","postales","💌"]];
cats.forEach(([n, s, e], i) => (out += `INSERT INTO categories (id,name,slug,emoji,position) VALUES (${q(randomUUID())},${q(n)},${q(s)},${q(e)},${i}) ON CONFLICT (slug) DO NOTHING;\n`));
const prods = [
  ["Mug Doshi Clásico","mugs",35000,20,"Mug de cerámica de 11 oz con Doshi saludando. Apto para microondas y lavavajillas."],
  ["Mug Doshi Dormilón","mugs",38000,15,"Mug de 11 oz con Doshi durmiendo sobre una nube morada."],
  ["Camiseta Doshi Oversize","camisetas",65000,25,"Camiseta oversize 100% algodón, estampado frontal de Doshi. Tallas S a XL."],
  ["Camiseta Tamadoshi","camisetas",59000,18,"Camiseta clásica con el Tamadoshi pixel art."],
  ["Pin Esmaltado Doshi","pines",15000,50,"Pin metálico esmaltado de 3 cm con broche de goma."],
  ["Pin Doshi Corazón","pines",15000,40,"Pin esmaltado de Doshi abrazando un corazón."],
  ["Set de Botones x4","botones",12000,60,"Cuatro botones de 3.8 cm con diferentes caras de Doshi."],
  ["Llavero Acrílico Doshi","llaveros",14000,45,"Llavero acrílico doble cara de 5 cm."],
  ["Llavero Peluche Mini","llaveros",28000,12,"Mini peluche de Doshi con argolla para llaves o morral."],
  ["Pack Stickers Kawaii x10","stickers",10000,100,"10 stickers vinilo resistentes al agua."],
  ["Sticker Holográfico","stickers",4000,120,"Sticker holográfico de Doshi, 7 cm."],
  ["Poster Doshi Galaxia A3","posters",25000,30,"Poster A3 en papel propalcote 200 g."],
  ["Set de Postales x5","postales",15000,40,"Cinco postales ilustradas tamaño 10x15 cm."],
];
for (const [n, c, p, st, d] of prods)
  out += `INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES (${q(randomUUID())},${q(n)},${q(slug(n))},${q(d)},${p},${st},(SELECT id FROM categories WHERE slug=${q(c)})) ON CONFLICT (slug) DO NOTHING;\n`;
fs.writeFileSync("supabase-setup.sql", out);
console.log("supabase-setup.sql", out.length, "chars");
