"use client";
import { useEffect, useId, useRef, useState } from "react";
import { BagIcon, TagIcon } from "@/components/icons";
import { CategoryIcon } from "@/components/category-icon";

export type CatOption = { value: string; label: string; kind?: "category" | "none" | "all" };

function OptIcon({ o, className = "h-4 w-4" }: { o: CatOption; className?: string }) {
  if (o.kind === "all") return <BagIcon className={className} />;
  if (o.kind === "none") return <TagIcon className={`${className} opacity-50`} />;
  return <CategoryIcon name={o.label} className={className} />;
}

/**
 * Lista desplegable con los íconos de línea de las categorías (un <select> normal solo puede mostrar emojis).
 * Envía el valor en un campo oculto con el mismo "name", así funciona igual dentro de cualquier formulario.
 */
export function CategorySelect({ name, options, defaultValue = "", className = "", label, onChange }: { name: string; options: CatOption[]; defaultValue?: string; className?: string; label?: string; onChange?: (v: string) => void }) {
  const [value, _setValue] = useState(defaultValue);
  const setValue = (v: string) => { _setValue(v); onChange?.(v); };
  const [open, _setOpen] = useState(false);
  const [active, _setActive] = useState(0);
  // Refs para que el teclado funcione aunque se presionen teclas muy rápido (antes de que React redibuje)
  const openRef = useRef(false), activeRef = useRef(0);
  const setOpen = (v: boolean) => { openRef.current = v; _setOpen(v); };
  const setActive = (f: number | ((a: number) => number)) => { const v = typeof f === "function" ? f(activeRef.current) : f; activeRef.current = v; _setActive(v); };
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const sel = options.find((o) => o.value === value) ?? options[0];

  // Cerrar al tocar fuera
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", h);
    return () => document.removeEventListener("pointerdown", h);
  }, [open]);

  const show = () => { setActive(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
  const pick = (o: CatOption) => { setValue(o.value); setOpen(false); };

  function onKey(e: React.KeyboardEvent) {
    if (!openRef.current && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); show(); return; }
    if (!openRef.current) return;
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(options[activeRef.current]); }
    else if (e.key === "Tab") setOpen(false);
  }

  return (
    <div ref={box} className={`relative ${className}`}>
      <input type="hidden" name={name} value={value} />
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-label={label}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}
        className={`input flex items-center gap-2 text-left ${open ? "border-doshi-500 ring-4 ring-doshi-100" : ""}`}>
        <span className="text-doshi-600"><OptIcon o={sel} /></span>
        <span className="min-w-0 flex-1 truncate">{sel.label}</span>
        <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <ul id={listId} role="listbox" aria-label={label}
          className="absolute left-0 right-0 z-40 mt-1.5 max-h-72 min-w-[12rem] overflow-y-auto rounded-xl border border-doshi-100 bg-white p-1 shadow-xl dark:border-[#33284f] dark:bg-[#18122a]">
          {options.map((o, i) => {
            const isSel = o.value === value;
            return (
              <li key={o.value || "_"} role="option" aria-selected={isSel}
                onPointerEnter={() => setActive(i)} onClick={() => pick(o)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${i === active ? "bg-doshi-50 dark:bg-[#2c2246]" : ""} ${isSel ? "font-bold text-doshi-800 dark:text-doshi-200" : "text-gray-700 dark:text-gray-200"}`}>
                <span className={isSel ? "text-doshi-600" : "text-gray-500"}><OptIcon o={o} /></span>
                <span className="flex-1">{o.label}</span>
                {isSel && <svg viewBox="0 0 24 24" className="h-4 w-4 text-doshi-600" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M20 6 9 17l-5-5" /></svg>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
