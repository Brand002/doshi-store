import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";

// Dirección oficial de la tienda: las visitas a www.doshistore.com o a doshi-store.onrender.com se envían aquí
const CANONICAL_HOST = (() => { try { return new URL(process.env.NEXT_PUBLIC_SITE_URL || "").host; } catch { return ""; } })();
const REDIRECT_HOSTS = new Set(["www.doshistore.com", "doshi-store.onrender.com"]);
const PROTECTED = ["/admin", "/cuenta", "/checkout", "/carrito", "/pago-demo", "/pagar", "/transferencia"];

/** Id anónimo del navegador (estadísticas y alias del chat de la comunidad): se crea en la primera página que se abre,
 *  antes de cualquier llamada a la API, para que todas usen el mismo y no se creen varios a la vez. */
function withVisitor(req: NextRequest, res: NextResponse) {
  if (req.method === "GET" && !/^[\w-]{20,40}$/.test(req.cookies.get("dvid")?.value ?? "")) {
    res.cookies.set("dvid", crypto.randomUUID(), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 24 * 3600 });
  }
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Páginas (no la API: webhooks y avisos de pagos/envíos pueden seguir llegando a la dirección vieja)
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  if (CANONICAL_HOST && host !== CANONICAL_HOST && REDIRECT_HOSTS.has(host) && !pathname.startsWith("/api/") && (req.method === "GET" || req.method === "HEAD")) {
    return NextResponse.redirect(`https://${CANONICAL_HOST}${pathname}${search}`, 308);
  }
  if (!pathname.startsWith("/api/") && !PROTECTED.some((p) => pathname.startsWith(p))) return withVisitor(req, NextResponse.next());

  // API: las peticiones que cambian datos solo se aceptan desde la propia tienda (protección CSRF extra).
  // El webhook de Wompi queda fuera: llega desde los servidores de Wompi y se valida con su firma.
  if (pathname.startsWith("/api/")) {
    const unsafe = !["GET", "HEAD", "OPTIONS"].includes(req.method);
    if (unsafe && !pathname.startsWith("/api/webhooks/")) {
      const site = req.headers.get("sec-fetch-site");
      const origin = req.headers.get("origin");
      const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
      let crossOrigin = site === "cross-site";
      if (origin) { try { crossOrigin ||= new URL(origin).host !== host; } catch { crossOrigin = true; } }
      if (crossOrigin) return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
    }
    return NextResponse.next();
  }

  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  const toLogin = () => {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    const motivo = pathname.startsWith("/carrito") || pathname.startsWith("/checkout") ? "&motivo=compra" : "";
    url.search = `?next=${encodeURIComponent(pathname + search)}${motivo}`;
    return NextResponse.redirect(url);
  };

  // El rol NO se lee del token (puede estar desactualizado si el admin cambió el rol del usuario).
  // Aquí solo se exige sesión; el permiso de admin se verifica contra la base de datos en requireAdmin().
  if (pathname.startsWith("/admin") && !session) return toLogin();
  if ((pathname.startsWith("/cuenta") || pathname.startsWith("/checkout") || pathname.startsWith("/carrito") || pathname.startsWith("/pago-demo") || pathname.startsWith("/pagar") || pathname.startsWith("/transferencia")) && !session) return toLogin();

  return withVisitor(req, NextResponse.next());
}

// Todas las páginas (para la redirección al dominio oficial); se excluyen los archivos estáticos
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|robots.txt|sitemap.xml).*)"] };
