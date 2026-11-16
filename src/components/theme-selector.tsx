"use client";
import { useEffect, useState, useTransition } from "react";
import { setThemeAction } from "@/app/actions/auth";
import { MonitorIcon, MoonIcon, SunIcon } from "@/components/icons";

type Theme = "light" | "dark" | "system";
const OPTIONS: { value: Theme; label: string; icon: React.ReactNode }[] = [
  { value: "light", label: "Claro", icon: <SunIcon className="h-4 w-4" /> },
  { value: "dark", label: "Oscuro", icon: <MoonIcon className="h-4 w-4" /> },
  { value: "system", label: "Automático", icon: <MonitorIcon className="h-4 w-4" /> },
];

/** Aplica el tema al instante en la página (antes de que el servidor confirme). */
function apply(t: Theme) {
  const root = document.documentElement;
  root.dataset.themePref = t;
  const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
}

export function ThemeSelector({ initial, compact = false }: { initial: Theme; compact?: boolean }) {
  const [theme, setTheme] = useState<Theme>(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);

  // En modo automático, sigue los cambios del sistema mientras la página está abierta
  useEffect(() => {
    if (theme !== "system") return;
    const m = window.matchMedia("(prefers-color-scheme: dark)");
    const f = () => apply("system");
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [theme]);

  function choose(t: Theme) {
    setTheme(t);
    apply(t);
    setSaved(false);
    start(async () => { await setThemeAction(t); setSaved(true); });
  }

  return (
    <div>
      <div role="radiogroup" aria-label="Apariencia" className={`grid grid-cols-3 gap-1 rounded-xl p-1 ${compact ? "bg-doshi-900" : "bg-doshi-50"}`}>
        {OPTIONS.map((o) => {
          const active = theme === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => choose(o.value)}
              className={`flex items-center justify-center rounded-lg font-bold transition ${compact ? "flex-col gap-0.5 px-1 py-1.5 text-[11px]" : "gap-1 px-2 py-2 text-xs"} ${
                compact
                  ? active ? "bg-doshi-600 text-white" : "text-doshi-200 hover:bg-doshi-800"
                  : active ? "bg-doshi-600 text-white shadow-sm" : "text-doshi-800 hover:bg-white"
              }`}
            >
              <span aria-hidden>{o.icon}</span>{o.label}
            </button>
          );
        })}
      </div>
      {!compact && (
        <p className="mt-2 text-xs text-gray-500">
          {pending ? "Guardando…" : saved ? "Guardado ✔ Se aplica en todos tus dispositivos." : "Automático usa el modo de tu celular o computador."}
        </p>
      )}
    </div>
  );
}
