"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Cierra solos los menús desplegables hechos con <details data-dropdown>:
 * al tocar o hacer clic en cualquier otra parte, al presionar Escape, al elegir una opción y al cambiar de página.
 * (Las preguntas frecuentes no usan data-dropdown, así que siguen abiertas hasta que el usuario las cierre.)
 */
export function DropdownAutoClose() {
  const path = usePathname();

  useEffect(() => {
    const closeAll = (except?: Element | null) =>
      document.querySelectorAll<HTMLDetailsElement>("details[data-dropdown][open]").forEach((d) => { if (d !== except) d.open = false; });

    const onPointer = (e: PointerEvent) => closeAll((e.target as Element | null)?.closest?.("details[data-dropdown]"));
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeAll(); };
    // Al elegir una opción del menú (enlace o botón dentro del panel), se cierra
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      const d = t?.closest?.("details[data-dropdown]");
      if (d && !t?.closest("summary") && t?.closest("a,button")) (d as HTMLDetailsElement).open = false;
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  // Al navegar a otra página
  useEffect(() => {
    document.querySelectorAll<HTMLDetailsElement>("details[data-dropdown][open]").forEach((d) => { d.open = false; });
  }, [path]);

  return null;
}
