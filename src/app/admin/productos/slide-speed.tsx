"use client";
import { Spinner } from "@/components/forms/submit-button";
import { useEffect, useState, useTransition } from "react";
import { saveCardSlideAction } from "@/app/actions/store-settings";

const PRESETS = [1.5, 2, 3, 5];

/** Ajuste: cada cuánto pasan solas las fotos en las tarjetas de la tienda */
export function SlideSpeed({ initial }: { initial: number }) {
  const [on, setOn] = useState(initial > 0);
  const [sec, setSec] = useState(initial > 0 ? initial / 1000 : 2);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [dot, setDot] = useState(0);
  const ms = on ? Math.round(sec * 1000) : 0;

  // Vista previa con el tiempo elegido
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setDot((d) => (d + 1) % 3), sec * 1000);
    return () => clearInterval(t);
  }, [on, sec]);

  const save = () => start(async () => {
    const r = await saveCardSlideAction(ms);
    if (r.ok) { setSaved(ms); setMsg("Guardado ✔ Ya se aplica en la tienda"); setTimeout(() => setMsg(null), 2500); }
    else setMsg(r.error ?? "No se pudo guardar");
  });

  return (
    <div className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-black text-doshi-950">Fotos en la tienda</p>
          <p className="text-xs text-gray-500">En las tarjetas, las fotos de cada producto pasan solas.</p>
        </div>
        <div className="flex items-center gap-3">
          {msg && <span className="text-xs font-semibold text-emerald-700">{msg}</span>}
          <button type="button" onClick={save} disabled={pending || ms === saved} className="btn-primary px-4 py-2 text-sm">{pending ? <><Spinner />Guardando…</> : "Guardar"}</button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="h-4 w-4 accent-doshi-600" /> Pasar solas
        </label>
        <div className={`flex flex-wrap items-center gap-3 ${on ? "" : "pointer-events-none opacity-40"}`}>
          <span className="text-sm text-gray-600">cada</span>
          <input type="range" min={1} max={15} step={0.5} value={sec} onChange={(e) => setSec(+e.target.value)} className="w-40 accent-doshi-600" aria-label="Segundos" />
          <span className="w-16 text-sm font-black text-doshi-800">{sec.toLocaleString("es-CO")} seg</span>
          <div className="flex gap-1">
            {PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setSec(p)} className={`rounded-lg border px-2 py-1 text-xs font-bold ${sec === p ? "border-doshi-600 bg-doshi-50 text-doshi-800" : "border-doshi-100 text-gray-600 hover:border-doshi-300"}`}>{p.toLocaleString("es-CO")}s</button>
            ))}
          </div>
          <div className="flex items-center gap-1" title="Vista previa del ritmo">
            {[0, 1, 2].map((k) => <span key={k} className={`h-1.5 rounded-full transition-all ${k === dot ? "w-4 bg-doshi-600" : "w-1.5 bg-gray-300"}`} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
