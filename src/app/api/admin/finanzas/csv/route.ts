import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** El informe ahora se descarga en Excel con formato: los enlaces viejos del CSV llevan al nuevo. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const origin = host ? `${req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "")}://${host}` : url.origin;
  return NextResponse.redirect(new URL(`/api/admin/finanzas/excel${url.search}`, origin));
}
