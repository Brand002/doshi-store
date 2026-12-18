"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CommunityChat } from "./community-chat";

/** Abre el chat de los doshis desde cualquier botón de la tienda */
export function openCommunity() { window.dispatchEvent(new Event("doshi:open-community")); }

export function OpenCommunityButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return <button type="button" onClick={openCommunity} className={className} aria-label="Chat de los doshis" title="Chat de los doshis">{children}</button>;
}

/** Ventana del chat de los doshis (como el chat con asesor). Mientras está abierta se oculta el botón del asesor. */
export function CommunityWidget() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const o = () => setOpen(true);
    window.addEventListener("doshi:open-community", o);
    return () => window.removeEventListener("doshi:open-community", o);
  }, []);
  useEffect(() => { if (path?.startsWith("/comunidad")) setOpen(true); }, [path]); // el enlace /comunidad la abre sola
  useEffect(() => { window.dispatchEvent(new CustomEvent("doshi:community", { detail: open })); }, [open]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  return open ? <CommunityChat panel onClose={() => setOpen(false)} /> : null;
}
