# 💜 Doshi Store — Tienda virtual (Next.js + PostgreSQL + Wompi)

Tienda en línea completa con panel de administrador y pagos con **PSE, Visa, Mastercard y Nequi** a través de **Wompi (Bancolombia)**.

## Funcionalidades

**Clientes**
- Catálogo con **menú lateral de categorías**, **barra de búsqueda** y orden por precio.
- Página de producto, carrito (se guarda en el navegador) y envío gratis desde un monto configurable.
- Registro con datos personales (documento, teléfono, dirección, ciudad, departamento, país) e inicio de sesión.
- Checkout → redirección al **Web Checkout de Wompi** (PSE, tarjetas débito/crédito Visa y Mastercard nacionales e internacionales, Nequi).
- "Mi cuenta": editar datos, cambiar contraseña, ver pedidos, estado, transportadora y guía, y **reintentar el pago** si falló.

**Administrador** (`/admin`)
- Resumen: ventas, pedidos por alistar, en camino, stock bajo y clientes.
- **Pedidos**: los pedidos pagados aparecen automáticamente con un contador en el menú. Filtros por estado, búsqueda, botón rápido *Alistar → Enviado → Entregado*, lista de alistamiento imprimible, datos de envío, transportadora y número de guía.
- **Productos**: crear, editar, eliminar, ocultar/mostrar, subir imagen (o URL), precio, stock y categoría.
- **Categorías**: aparecen en el menú lateral del panel y de la tienda; se pueden crear, editar (nombre, emoji, posición) y eliminar.
- **Clientes**: lista con total comprado y opción de dar o quitar el rol de administrador.

**Seguridad**
- Contraseñas con bcrypt y sesión JWT en cookie httpOnly.
- `/admin` protegido por rol (middleware y verificación en cada acción del servidor).
- Precios y stock **siempre se recalculan en el servidor**: el navegador no puede alterar el total.
- Firma de integridad SHA-256 en cada pago y **verificación de la firma de los eventos (webhook)** de Wompi.
- Se valida que el monto pagado coincida con el total del pedido; el stock se descuenta una sola vez (todo es idempotente).

## Tecnologías
Next.js 14 (App Router, Server Actions) · TypeScript · Tailwind CSS · PostgreSQL · Drizzle ORM · Zod · jose · bcryptjs

---

## 1. Probar en tu PC (sin instalar PostgreSQL ni Wompi)

Solo necesitas **Node.js 20 o 22 LTS** → https://nodejs.org (en Windows marca "Add to PATH" al instalar).

Abre una terminal (PowerShell o la de VS Code) **dentro de la carpeta del proyecto** y ejecuta:

```powershell
npm install
copy .env.example .env      # en Mac/Linux: cp .env.example .env
npm run setup               # crea la base de datos local (.data) + admin + productos de ejemplo
npm run dev
```

Abre **http://localhost:3000**

- **Tienda:** crea una cuenta, agrega productos al carrito y paga.
- **Pagos:** mientras las llaves de Wompi del `.env` digan `XXXX`, se abre una **pasarela de prueba** donde eliges PSE, tarjeta o Nequi y haces clic en *Aprobar* o *Simular rechazo*. No se cobra nada. Esta pasarela solo funciona con `npm run dev`; en producción se desactiva sola.
- **Admin:** http://localhost:3000/admin con `admin@doshi.co` / `Admin123*`. Ahí ves el pedido pagado, lo alistas y lo marcas como enviado.

> El `.env.example` trae `DATABASE_URL="pglite:./.data"`, una base de datos PostgreSQL embebida que no hay que instalar. Para borrar todo y empezar de cero: elimina la carpeta `.data` y vuelve a correr `npm run setup`.
> Para usar PostgreSQL real (local, Neon o Supabase), cambia `DATABASE_URL` por tu cadena `postgresql://…` y corre `npm run setup` otra vez.

**Problemas comunes en Windows**
- *"npm no se reconoce"*: instala Node.js y cierra y vuelve a abrir la terminal.
- *"la ejecución de scripts está deshabilitada"* (PowerShell): ejecuta `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` o usa la terminal **cmd**.
- *El puerto 3000 está ocupado*: usa `npm run dev -- -p 3001`.
- *Error de la base de datos al iniciar*: cierra todas las terminales donde esté corriendo la tienda (la base local solo admite un proceso a la vez), borra `.data` y corre `npm run setup`.

### Variables de entorno

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL |
| `DATABASE_SSL` | `"true"` para bases de datos en la nube (Neon, Supabase, Railway) |
| `JWT_SECRET` | Texto aleatorio de 32 caracteres o más (`openssl rand -base64 48`) |
| `NEXT_PUBLIC_SITE_URL` | URL pública de la tienda (Wompi devuelve al cliente a `/pedido/resultado`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Administrador que crea `npm run db:seed` |
| `WOMPI_ENV` | `sandbox` (pruebas) o `production` |
| `NEXT_PUBLIC_WOMPI_PUBLIC_KEY` | Llave pública (`pub_test_…` o `pub_prod_…`) |
| `WOMPI_INTEGRITY_SECRET` | Secreto de integridad |
| `WOMPI_EVENTS_SECRET` | Secreto de eventos |
| `DEMO_PAYMENTS` | `"true"` activa la pasarela simulada en producción cuando no hay llaves de Wompi (solo para mostrar la tienda; quítala al configurar Wompi) |
| `SHIPPING_COST` | Costo de envío en COP (ej. `12000`) |
| `FREE_SHIPPING_FROM` | Envío gratis desde este subtotal (`0` = nunca) |

## 2. Configurar Wompi

1. Crea tu cuenta en **https://comercios.wompi.co**.
2. Ve a **Desarrolladores → Llaves del API** y copia, en modo *Pruebas* (sandbox):
   - Llave pública → `NEXT_PUBLIC_WOMPI_PUBLIC_KEY`
   - Secreto de integridad → `WOMPI_INTEGRITY_SECRET`
   - Secreto de eventos → `WOMPI_EVENTS_SECRET`
3. En **URL de eventos** pon `https://TU-DOMINIO/api/webhooks/wompi`.
   Para probarlo en local, expón tu puerto con `npx ngrok http 3000` o `cloudflared tunnel --url http://localhost:3000`.
4. Haz una compra de prueba. Datos de prueba en sandbox:
   - **Tarjeta aprobada:** `4242 4242 4242 4242` (cualquier fecha futura y CVC)
   - **Tarjeta rechazada:** `4111 1111 1111 1111`
   - **PSE:** elige el banco de prueba y el resultado (aprobado o rechazado).
5. Cuando Wompi apruebe tu comercio, cambia a llaves `prod`, `WOMPI_ENV="production"` y la URL de eventos de producción.

**Flujo de pago:** Checkout → se crea el pedido (*Pendiente de pago*) → Wompi → el cliente paga → Wompi envía el evento al webhook **y** redirige al cliente a `/pedido/resultado` → el pedido pasa a **Pagado · por alistar** y aparece en el panel → alistas → marcas *Enviado* con guía → *Entregado*.

> **Sobre pagos internacionales:** Wompi cobra siempre en **pesos colombianos (COP)**. Las tarjetas Visa y Mastercard de otros países funcionan (el banco del cliente hace la conversión de moneda). **PSE solo sirve con cuentas de bancos colombianos.** Para abrir la cuenta de Wompi necesitas cédula o NIT colombiano y una cuenta bancaria en Colombia.

## 3. Publicar en internet (Vercel + Supabase)

1. **Supabase:** crea un proyecto en la región *East US (N. Virginia)*. Luego ve a **Connect → Session pooler** y copia la cadena (puerto 5432).
2. **Crear las tablas desde tu PC** (PowerShell, sin tocar tu `.env`):
   ```powershell
   $env:DATABASE_URL="postgresql://postgres.REF:CLAVE@aws-0-us-east-1.pooler.supabase.com:5432/postgres"
   $env:DATABASE_SSL="true"
   npm run setup
   ```
3. **GitHub:** sube el proyecto. El `.env` y la carpeta `.data` no se suben.
4. **Vercel:** ve a *Add New → Project*, importa el repositorio y agrega las variables de entorno:
   - `DATABASE_URL`: la cadena del **Transaction pooler** (puerto **6543**).
   - `DATABASE_SSL=true`
   - `JWT_SECRET`: un texto aleatorio nuevo.
   - `NEXT_PUBLIC_SITE_URL`: tu dominio de Vercel.
   - Las llaves de Wompi, `SHIPPING_COST` y `FREE_SHIPPING_FROM`.
   - Después haz clic en *Deploy*.
5. **Wompi:** en la URL de eventos pon `https://TU-DOMINIO/api/webhooks/wompi`.

> Si cambias `NEXT_PUBLIC_SITE_URL` o las llaves de Wompi, haz **Redeploy**: Vercel solo las aplica al compilar.
> Si la clave de Supabase tiene símbolos (`@ # / ?`), codifícalos en la URL (por ejemplo `@` → `%40`).

## Estructura

```
src/
  app/
    (store)/          tienda: inicio, producto, carrito, checkout, login, registro, cuenta, resultado
    admin/            panel: resumen, pedidos, productos, categorías, clientes
    api/orders        crea el pedido y la URL firmada de Wompi
    api/webhooks/wompi  recibe y verifica los eventos de pago
    api/images/[id]   sirve las imágenes subidas
    actions/          server actions (auth y admin)
  db/schema.ts        tablas: users, categories, products, orders, order_items
  lib/wompi.ts        firma de integridad, verificación de eventos y aplicación del pago
  middleware.ts       protege /admin, /cuenta y /checkout
scripts/seed.mjs      admin + datos de ejemplo
```

## Comandos

| Comando | Uso |
|---|---|
| `npm run dev` | Desarrollo |
| `npm run build` / `npm start` | Producción |
| `npm run setup` | Crea las tablas + admin + datos de ejemplo (primer uso) |
| `npm run db:push` | Crea o actualiza las tablas según `src/db/schema.ts` |
| `npm run db:seed` | Admin + datos de ejemplo (se puede repetir sin duplicar) |
| `npm run db:studio` | Explorador visual de la base de datos |
