"use client";
import { createContext, useContext } from "react";
import { IconByKey, iconKeyForName } from "./icons";

/** Íconos elegidos por el admin para cada categoría: { "Decoración": "standee", ... } */
const Ctx = createContext<Record<string, string>>({});
export function CategoryIconsProvider({ value, children }: { value: Record<string, string>; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Ícono de una categoría: el que eligió el admin (icon o el guardado para ese nombre) o, si no, uno automático según el nombre */
export function CategoryIcon({ name, icon, className = "h-4 w-4" }: { name: string; icon?: string | null; className?: string }) {
  const chosen = useContext(Ctx);
  return <IconByKey k={icon || chosen[name] || iconKeyForName(name)} className={className} />;
}
