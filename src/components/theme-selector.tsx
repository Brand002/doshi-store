"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { setThemeAction } from "@/app/actions/auth";
import { MonitorIcon, MoonIcon, SunIcon } from "@/components/icons";

export type Theme = "light" | "dark" | "system";
const OPTIONS: { value: Theme; label: string; hint: string; Icon: typeof SunIcon }[] = [
  { value: "system", label: "Automático", hint: "Igual que tu celular o computador", Icon: MonitorIcon },
  { value: "light", label: "Claro", hint: "Fondo blanco", Icon: SunIcon },
  { value: "dark", label: "Oscuro", hint: "Fondo oscuro, descansa la vista", Icon: MoonIcon },
];

/** Aplica el tema al instante en la página (antes de que el servidor confirme). */
function apply(t: Theme) {
  const root = document.documentElement;
  root.dataset.themePref = t;
  const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
}

/** Estado compartido: elegir, aplicar, guardar (en el dispositivo y en la cuenta si hay sesión) y seguir al sistema en "Automático" */
function useTheme(initial: Theme) {
  const [theme, setTheme] = useState<Theme>(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState<null | "account" | "device">(null);

  // Si otra parte de la página cambia el tema (menú, cuenta…), este control se entera
  useEffect(() => {
    const on = (e: Event) => setTheme((e as CustomEvent<Theme>).detail);
    window.addEventListener("doshi-theme", on);
    return () => window.removeEventListener("doshi-theme", on);
  }, []);

  // En modo automático, sigue los cambios del sistema mientras la página está abierta (ej.: modo noche del celular)
  useEffect(() => {
    if (theme !== "system") return;
    const m = window.matchMedia("(prefers-color-scheme: dark)");
    const f = () => apply("system");
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [theme]);

  function choose(t: Theme) {
    setTheme(t);
    apply(t);
    setSaved(null);
    window.dispatchEvent(new CustomEvent("doshi-theme", { detail: t }));
    start(async () => { const r = await setThemeAction(t); setSaved(r.account ? "account" : "device"); });
  }
  return { theme, choose, pending, saved };
}

/** Selector de 3 botones (Mi cuenta, menú del celular, panel de admin) */
export function ThemeSelector({ initial, compact = false, hint = true }: { initial: Theme; compact?: boolean; hint?: boolean }) {
  const { theme, choose, pending, saved } = useTheme(initial);
  return (
    <div>
      <div role="radiogroup" aria-label="Apariencia" className={`grid grid-cols-3 gap-1 rounded-xl p-1 ${compact ? "bg-doshi-900" : "bg-doshi-50 dark:bg-[#211936]"}`}>
        {OPTIONS.map(({ value, label, Icon }) => {
          const active = theme === value;
          return (
            <button key={value} type="button" role="radio" aria-checked={active} onClick={() => choose(value)}
              className={`flex items-center justify-center rounded-lg font-bold transition ${compact || !hint ? "flex-col gap-0.5 px-1 py-1.5 text-[11px]" : "gap-1 px-2 py-2 text-xs"} ${
                compact
                  ? active ? "bg-doshi-600 text-white" : "text-doshi-200 hover:bg-doshi-800"
                  : active ? "bg-doshi-600 text-white shadow-sm" : "text-doshi-800 hover:bg-white dark:text-doshi-200 dark:hover:bg-[#2c2246]"
              }`}>
              <Icon className="h-4 w-4 shrink-0" />{label}
            </button>
          );
        })}
      </div>
      {!compact && hint && (
        <p className="mt-2 text-xs text-gray-500">
          {pending ? "Guardando…" : saved === "account" ? "Guardado ✔ Se aplica en todos tus dispositivos." : saved === "device" ? "Guardado ✔ en este dispositivo." : "Automático usa el modo de tu celular o computador."}
        </p>
      )}
    </div>
  );
}

/** Botón de la barra de arriba (computador): muestra el modo actual y abre las 3 opciones */
export function ThemeMenu({ initial }: { initial: Theme }) {
  const { theme, choose } = useTheme(initial);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const cur = OPTIONS.find((o) => o.value === theme) ?? OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}
        title={`Apariencia: ${cur.label}`} aria-label={`Apariencia: ${cur.label}`}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-doshi-800 transition hover:bg-doshi-100 dark:text-doshi-200 dark:hover:bg-[#2c2246]">
        <cur.Icon className="h-5 w-5" />
      </button>
      {open && (
        <div role="menu" aria-label="Apariencia" className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-doshi-100 bg-white p-1.5 shadow-xl dark:border-[#33284f] dark:bg-[#18122a]">
          <p className="px-3 pb-1 pt-1.5 text-[11px] font-black uppercase tracking-wider text-doshi-700 dark:text-doshi-300">Apariencia</p>
          {OPTIONS.map(({ value, label, hint, Icon }) => {
            const active = theme === value;
            return (
              <button key={value} type="button" role="menuitemradio" aria-checked={active} onClick={() => { choose(value); setOpen(false); }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${active ? "bg-doshi-50 dark:bg-[#2c2246]" : "hover:bg-doshi-50 dark:hover:bg-[#2c2246]"}`}>
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${active ? "bg-doshi-600 text-white" : "bg-doshi-50 text-doshi-700 dark:bg-[#211936] dark:text-doshi-200"}`}><Icon className="h-4 w-4" /></span>
                <span className="flex-1">
                  <span className="block text-sm font-bold text-gray-900 dark:text-gray-100">{label}</span>
                  <span className="block text-xs text-gray-500">{hint}</span>
                </span>
                {active && <svg viewBox="0 0 24 24" className="h-4 w-4 text-doshi-600" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M20 6 9 17l-5-5" /></svg>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
