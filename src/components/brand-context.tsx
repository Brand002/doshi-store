"use client";
import { createContext, useContext } from "react";
import { DEFAULT_APPEARANCE, type Appearance, type BrandImages } from "@/lib/appearance";

export type BrandInfo = { images: BrandImages; appearance: Appearance };
const EMPTY: BrandInfo = { images: { main: { light: null, dark: null }, icon: { light: null, dark: null } }, appearance: DEFAULT_APPEARANCE };
const Ctx = createContext<BrandInfo>(EMPTY);

export function BrandProvider({ value, children }: { value: BrandInfo; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useBrand = () => useContext(Ctx);
