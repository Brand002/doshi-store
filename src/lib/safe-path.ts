/**
 * Ruta interna segura para redirigir o enlazar (evita "open redirect" y enlaces a otros sitios).
 * Acepta solo rutas del mismo sitio como "/cuenta?x=1"; rechaza "//otro.com", "/\otro.com", "javascript:", etc.
 */
export function safeInternalPath(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string") return fallback;
  const s = raw.trim();
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\") || /[\u0000-\u001f\u007f]/.test(s)) return fallback;
  try {
    const u = new URL(s, "http://doshi.local");
    if (u.origin !== "http://doshi.local") return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
