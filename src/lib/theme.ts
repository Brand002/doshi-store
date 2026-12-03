import "server-only";
import { cookies } from "next/headers";
import { getCurrentUser } from "./auth";

export type ThemePref = "light" | "dark" | "system";
export const THEME_COOKIE = "doshi_theme";
const valid = (t: unknown): t is ThemePref => t === "light" || t === "dark" || t === "system";

/** Apariencia de quien visita: la de su cuenta, o la elegida en este dispositivo, o automática (la del sistema) */
export async function getThemePref(): Promise<ThemePref> {
  const u = await getCurrentUser();
  if (u && valid(u.theme)) return u.theme;
  const c = cookies().get(THEME_COOKIE)?.value;
  return valid(c) ? c : "system";
}
