/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== "production";

// Política de seguridad de contenido: de dónde puede cargar la página scripts, estilos, imágenes y conexiones.
// Next.js necesita scripts "inline" para arrancar; lo importante aquí es bloquear iframes ajenos, plugins,
// formularios hacia otros sitios y conexiones a dominios desconocidos.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  // Wompi: el pago propio tokeniza la tarjeta directamente con Wompi desde el navegador
  "connect-src 'self' https://sandbox.wompi.co https://production.wompi.co",
  "frame-src 'self' https://checkout.wompi.co https://*.wompi.co",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.wompi.co",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" }, // nadie puede meter la tienda dentro de otra página (clickjacking)
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://checkout.wompi.co\"), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }, // la pestaña de Wompi puede abrirse sin exponer esta página
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

const nextConfig = {
  poweredByHeader: false, // no anunciar que la tienda usa Next.js
  // La tienda no usa el optimizador de imágenes de Next.js: se desactiva (tiene fallas de seguridad conocidas
  // y con "cualquier dominio" permitido podía usarse para descargar imágenes de otros sitios a costa de la tienda)
  images: { unoptimized: true },
  experimental: {
    instrumentationHook: true,
    serverActions: { bodySizeLimit: "25mb" }, // las fotos van en base64 (~33% más pesadas)
    serverComponentsExternalPackages: ["@electric-sql/pglite", "pg"],
  },
  // La tienda se mudó a Render: la copia vieja de Vercel manda todo (páginas, app de escritorio, API) a la nueva dirección
  async redirects() {
    if (!process.env.VERCEL) return [];
    const to = process.env.MOVED_TO || "https://doshi-store.onrender.com";
    return [{ source: "/:path*", destination: `${to}/:path*`, permanent: false }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // El service worker solo puede controlar la tienda y nunca se guarda en caché vieja
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
      // Las respuestas de la API con datos personales nunca se guardan en cachés compartidas
      ...["orders", "pay", "chat", "coupons", "push", "admin"].map((p) => ({ source: `/api/${p}/:path*`, headers: [{ key: "Cache-Control", value: "no-store" }] })),
    ];
  },
};
export default nextConfig;
