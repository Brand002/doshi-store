import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { clientIp } from "@/lib/security";
import { registrationAllowedFrom } from "@/lib/geo/colombia";

/** ¿Desde esta conexión se puede crear cuenta? (no devuelve la IP; solo una huella corta para diagnóstico) */
export async function GET(req: Request) {
  const ip = clientIp(req);
  return NextResponse.json(
    { registro: registrationAllowedFrom(ip), huella: createHash("sha256").update(ip).digest("hex").slice(0, 8) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
