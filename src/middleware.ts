import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  const toLogin = () => {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    const motivo = pathname.startsWith("/carrito") || pathname.startsWith("/checkout") ? "&motivo=compra" : "";
    url.search = `?next=${encodeURIComponent(pathname + search)}${motivo}`;
    return NextResponse.redirect(url);
  };

  if (pathname.startsWith("/admin")) {
    if (!session) return toLogin();
    if (session.role !== "ADMIN") return NextResponse.redirect(new URL("/", req.url));
  }
  if ((pathname.startsWith("/cuenta") || pathname.startsWith("/checkout") || pathname.startsWith("/carrito") || pathname.startsWith("/pago-demo")) && !session) return toLogin();

  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/cuenta/:path*", "/checkout/:path*", "/carrito/:path*", "/pago-demo/:path*"] };
