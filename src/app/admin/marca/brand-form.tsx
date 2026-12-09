"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { saveBrandAction } from "@/app/actions/brand";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";

type Mode = "icon" | "full";

const DefaultMark = () => (
  <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden>
    <path d="M14 22 L18 8 L27 17 Q32 15 37 17 L46 8 L50 22 Q58 32 54 44 Q48 58 32 58 Q16 58 10 44 Q6 32 14 22Z" fill="#8540f5" />
    <ellipse cx="24" cy="36" rx="3.6" ry="4.4" fill="#240a4d" /><ellipse cx="40" cy="36" rx="3.6" ry="4.4" fill="#240a4d" />
  </svg>
);

/** Vista previa del encabezado en claro u oscuro (colores fijos, sin depender del modo del panel) */
function Preview({ src, mode, dark }: { src: string | null; mode: Mode; dark: boolean }) {
  const name = <span className="text-xl font-black tracking-tight" style={{ color: dark ? "#ede4ff" : "#3b0f80" }}>Doshi<span style={{ color: "#a275ff" }}>Store</span></span>;
  return (
    <div className="flex h-16 items-center rounded-xl border px-4" style={{ background: dark ? "#18122a" : "#ffffff", borderColor: dark ? "#2e2248" : "#ede4ff" }}>
      {src && mode === "full"
        ? <img src={src} alt="" className="h-9 w-auto max-w-[170px] object-contain object-left" />
        : <span className="flex items-center gap-2">{src ? <img src={src} alt="" className="h-9 w-9 object-contain" /> : <DefaultMark />}{name}</span>}
    </div>
  );
}

function useFilePreview() {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; setUrl(f ? URL.createObjectURL(f) : null); };
  return [url, onChange] as const;
}

export function BrandForm({ current }: { current: { src: string | null; srcDark: string | null; mode: Mode } }) {
  const [state, action] = useFormState(saveBrandAction, undefined);
  const [mode, setMode] = useState<Mode>(current.mode);
  const [light, onLight] = useFilePreview();
  const [dark, onDark] = useFilePreview();
  const shownLight = light ?? current.src;
  const shownDark = dark ?? current.srcDark ?? shownLight; // sin logo oscuro se usa el claro

  return (
    <form action={action} className="card space-y-5 p-5">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <p className="label">☀️ Modo claro</p>
          <Preview src={shownLight} mode={mode} dark={false} />
          <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" onChange={onLight} className="input py-2 text-sm" />
          <p className="text-xs text-gray-500">{current.src ? "Sube otro para reemplazarlo." : "Ahora: logo original de Doshi."}</p>
        </div>
        <div className="space-y-2">
          <p className="label">🌙 Modo oscuro <span className="font-normal text-gray-500">(opcional)</span></p>
          <Preview src={shownDark} mode={mode} dark />
          <input type="file" name="logoDark" accept="image/png,image/jpeg,image/webp" onChange={onDark} className="input py-2 text-sm" />
          <p className="text-xs text-gray-500">{current.srcDark ? "Sube otro para reemplazarlo." : "Si no subes uno, se usa el del modo claro."}</p>
        </div>
      </div>
      <p className="rounded-lg bg-doshi-50 p-2 text-xs text-doshi-800">La tienda muestra el de cada modo sola: si el cliente usa el celular o el computador en oscuro (o lo elige en la página), ve el logo oscuro. PNG con fondo transparente es lo ideal (máx. 2 MB cada uno). Los comprobantes PDF usan el del modo claro.</p>

      <div className="grid gap-2 sm:grid-cols-2">
        {([
          ["icon", "Ícono + nombre", "Imagen cuadrada (mascota o símbolo) con el texto “Doshi Store” al lado."],
          ["full", "Logo completo", "La imagen ya trae el nombre: se muestra sola, sin texto al lado."],
        ] as const).map(([id, t, d]) => (
          <label key={id} className={`cursor-pointer rounded-xl border p-3 text-sm ${mode === id ? "border-doshi-600 bg-doshi-50" : "border-gray-200"}`}>
            <input type="radio" name="mode" value={id} checked={mode === id} onChange={() => setMode(id)} className="mr-2 accent-doshi-600" />
            <b>{t}</b><p className="mt-1 text-xs text-gray-500">{d}</p>
          </label>
        ))}
      </div>

      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton className="btn-primary" pendingText="Guardando…">Guardar logo</SubmitButton>
        {current.srcDark && <button type="submit" name="reset" value="dark" className="btn-ghost">Quitar el del modo oscuro</button>}
        {(current.src || current.srcDark) && (
          <button type="submit" name="reset" value="all" className="btn-ghost text-red-600"
            onClick={(e) => { if (!confirm("¿Volver al logo original de Doshi?")) e.preventDefault(); }}>Volver al logo original</button>
        )}
      </div>
    </form>
  );
}
