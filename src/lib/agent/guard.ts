import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function adminOr401() {
  const me = await getCurrentUser();
  if (!me || me.role !== "ADMIN") return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) } as const;
  return { me } as const;
}
