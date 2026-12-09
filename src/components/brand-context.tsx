"use client";
import { createContext, useContext } from "react";

export type BrandInfo = { src: string | null; srcDark: string | null; mode: "icon" | "full" };
const Ctx = createContext<BrandInfo>({ src: null, srcDark: null, mode: "icon" });

export function BrandProvider({ value, children }: { value: BrandInfo; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useBrand = () => useContext(Ctx);
