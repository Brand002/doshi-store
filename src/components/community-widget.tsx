"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CommunityChat } from "./community-chat";

/** Abre el chat de los doshis desde cualquier botón de la tienda */
export function openCommunity() { window.dispatchEvent(new Event("doshi:open-community")); }

export function OpenCommunityButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return <button type="button" onClick={openCommunity} className={className} aria-label="Chat de los doshis" title="Chat de los doshis">{children}</button>;
}

/** Burbujita que presenta el chat de los doshis la primera vez que alguien entra a la tienda (en este navegador).
 *  Dura 5 s y se quita al tocar cualquier parte de la pantalla. */
export function CommunityHint() {
  const path = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (path?.startsWith("/comunidad")) return;
    let seen = true;
    try { seen = Boolean(localStorage.getItem("doshi_comm_hint")); localStorage.setItem("doshi_comm_hint", "1"); } catch { /* sin almacenamiento: no se muestra */ }
    if (seen) return;
    const t0 = setTimeout(() => setShow(true), 800);
    return () => clearTimeout(t0);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!show) return;
    const hide = () => setShow(false);
    const t = setTimeout(hide, 5000);
    const opts = { capture: true, passive: true } as const;
    window.addEventListener("pointerdown", hide, opts);
    window.addEventListener("keydown", hide, true);
    window.addEventListener("scroll", hide, opts);
    window.addEventListener("doshi:open-community", hide);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointerdown", hide, opts);
      window.removeEventListener("keydown", hide, true);
      window.removeEventListener("scroll", hide, opts);
      window.removeEventListener("doshi:open-community", hide);
    };
  }, [show]);
  if (!show) return null;
  return (
    <div role="status" className="comm-hint pointer-events-none absolute right-0 top-full z-50 mt-2.5 w-60 rounded-2xl bg-doshi-600 px-3.5 py-2.5 text-left text-sm font-semibold leading-snug text-white shadow-xl">
      <span className="absolute -top-1.5 right-4 h-3 w-3 rotate-45 bg-doshi-600" aria-hidden />
      🐾 <b>¡Nuevo! Chat de los doshis</b><br />
      <span className="font-normal text-white/90">El chat comunitario para hablar con otros doshis. Toca la 🐾 para entrar.</span>
    </div>
  );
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
