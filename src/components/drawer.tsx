"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { MenuIcon } from "./icons";

/** Menú lateral deslizable (icono de 3 rayas). Se cierra al navegar, con Escape o tocando fuera. */
export function Drawer({
  children,
  title,
  dark = false,
  buttonClassName = "",
}: {
  children: React.ReactNode;
  title?: React.ReactNode;
  dark?: boolean;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const pathname = usePathname();
  const params = useSearchParams();

  useEffect(() => setOpen(false), [pathname, params]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Abrir menú"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition ${dark ? "text-white hover:bg-doshi-900" : "text-doshi-900 hover:bg-doshi-100"} ${buttonClassName}`}
      >
        <MenuIcon className="h-6 w-6" />
      </button>

      {mounted && createPortal(<>
      <div
        className={`fixed print:hidden inset-0 z-50 bg-black/40 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menú"
        className={`fixed print:hidden inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto shadow-2xl transition-transform duration-300 ${open ? "translate-x-0" : "-translate-x-full"} ${dark ? "bg-doshi-950 text-doshi-100" : "bg-white"}`}
      >
        <div className={`flex items-center justify-between border-b p-4 ${dark ? "border-doshi-900" : "border-doshi-100"}`}>
          <div>{title}</div>
          <button type="button" aria-label="Cerrar menú" onClick={() => setOpen(false)} className={`rounded-lg px-2 py-1 text-2xl leading-none ${dark ? "hover:bg-doshi-900" : "hover:bg-doshi-100"}`}>×</button>
        </div>
        <div className="flex-1 p-3">{children}</div>
      </aside>
      </>, document.body)}
    </>
  );
}
