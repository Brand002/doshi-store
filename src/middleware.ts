import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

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

  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/cuenta/:path*", "/checkout/:path*", "/carrito/:path*", "/pago-demo/:path*", "/pagar/:path*", "/transferencia/:path*", "/api/:path*"] };
