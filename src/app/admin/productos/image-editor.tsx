"use client";
import { Spinner } from "@/components/forms/submit-button";
import { useCallback, useEffect, useRef, useState } from "react";

/** Tamaño final de cada foto (cuadrada, como se muestra en la tienda) */
export const OUT = 1200;

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    if (!src.startsWith("blob:") && !src.startsWith("data:")) i.crossOrigin = "anonymous";
    i.onload = () => res(i); i.onerror = () => rej(new Error("No se pudo abrir la imagen")); i.src = src;
  });
}

type View = { zoom: number; x: number; y: number; rot: 0 | 90 | 180 | 270; bg: string };

/** Escala con la que la foto completa cabe en el cuadro (sin recortar) */
function fitScale(img: HTMLImageElement, rot: number, size: number) {
  const w = rot % 180 ? img.height : img.width, h = rot % 180 ? img.width : img.height;
  return Math.min(size / w, size / h);
}
function coverScale(img: HTMLImageElement, rot: number, size: number) {
  const w = rot % 180 ? img.height : img.width, h = rot % 180 ? img.width : img.height;
  return Math.max(size / w, size / h);
}

/** Dibuja la foto con el encuadre elegido. x/y son el desplazamiento relativo al tamaño del cuadro (-1..1). */
export function render(ctx: CanvasRenderingContext2D, img: HTMLImageElement, v: View, size: number) {
  ctx.save();
  ctx.fillStyle = v.bg; ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2 + v.x * size, size / 2 + v.y * size);
  ctx.rotate((v.rot * Math.PI) / 180);
  const s = fitScale(img, v.rot, size) * v.zoom;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
  ctx.restore();
}

export async function exportSquare(img: HTMLImageElement, v: View): Promise<Blob> {
  const c = document.createElement("canvas"); c.width = OUT; c.height = OUT;
  render(c.getContext("2d")!, img, v, OUT);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo exportar"))), "image/jpeg", 0.88));
}

/** Procesa una foto nueva automáticamente: centrada y completa dentro del cuadro */
export async function autoSquare(src: string) {
  const img = await loadImage(src);
  return exportSquare(img, { zoom: 1, x: 0, y: 0, rot: 0, bg: "#ffffff" });
}

const BGS = [{ c: "#ffffff", n: "Blanco" }, { c: "#f6f1ff", n: "Lila" }, { c: "#f3f4f6", n: "Gris" }, { c: "#111111", n: "Negro" }];

export function ImageEditor({ src, onSave, onClose }: { src: string; onSave: (b: Blob) => void | Promise<void>; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [v, setV] = useState<View>({ zoom: 1, x: 0, y: 0, rot: 0, bg: "#ffffff" });
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const SIZE = 600; // resolución de la vista previa

  useEffect(() => { loadImage(src).then(setImg).catch((e) => setErr(e.message)); }, [src]);
  useEffect(() => { if (img && canvas.current) render(canvas.current.getContext("2d")!, img, v, SIZE); }, [img, v]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const fill = useCallback(() => img && setV((s) => ({ ...s, zoom: coverScale(img, s.rot, 1) / fitScale(img, s.rot, 1), x: 0, y: 0 })), [img]);

  function onDown(e: React.PointerEvent) {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, vx: v.x, vy: v.y };
  }
  function onMove(e: React.PointerEvent) {
    if (!drag.current || !canvas.current) return;
    const box = canvas.current.getBoundingClientRect();
    setV((s) => ({ ...s, x: drag.current!.vx + (e.clientX - drag.current!.x) / box.width, y: drag.current!.vy + (e.clientY - drag.current!.y) / box.height }));
  }
  function onWheel(e: React.WheelEvent) { setV((s) => ({ ...s, zoom: Math.min(5, Math.max(0.3, s.zoom * (e.deltaY < 0 ? 1.08 : 0.93))) })); }

  async function save() {
    if (!img) return;
    setSaving(true);
    try { await onSave(await exportSquare(img, v)); }
    catch { setErr("Esta imagen viene de otra página y no se puede editar. Descárgala y súbela como archivo."); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3" onClick={onClose}>
      <div className="card w-full max-w-lg space-y-3 p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="font-black text-doshi-950">Editar foto</p>
          <button type="button" onClick={onClose} className="rounded-lg px-2 text-2xl leading-none text-gray-500 hover:bg-gray-100">×</button>
        </div>
        <p className="text-xs text-gray-500">Arrastra para mover · rueda del mouse o el control para acercar · el cuadro es lo que se verá en la tienda.</p>
        <div className="relative mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-xl border border-doshi-200 bg-[repeating-conic-gradient(#eee_0%_25%,#fff_0%_50%)] bg-[length:20px_20px]">
          {err ? <p className="grid h-full place-items-center p-6 text-center text-sm text-red-600">{err}</p>
            : <canvas ref={canvas} width={SIZE} height={SIZE} className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
                onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} onWheel={onWheel} />}
          {/* guías de centro */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }).map((_, i) => <div key={i} className="border border-white/30" />)}
          </div>
        </div>

        <label className="flex items-center gap-3 text-sm">
          <span className="w-14 font-semibold text-gray-600">Zoom</span>
          <input type="range" min={0.3} max={5} step={0.01} value={v.zoom} onChange={(e) => setV({ ...v, zoom: +e.target.value })} className="flex-1 accent-doshi-600" />
          <span className="w-12 text-right text-xs text-gray-500">{Math.round(v.zoom * 100)}%</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setV({ ...v, x: 0, y: 0 })}>⊕ Centrar</button>
          <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setV({ ...v, zoom: 1, x: 0, y: 0 })}>Ver completa</button>
          <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={fill}>Llenar el cuadro</button>
          <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setV({ ...v, rot: (((v.rot + 270) % 360) as View["rot"]) })}>↺ Girar</button>
          <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setV({ ...v, rot: (((v.rot + 90) % 360) as View["rot"]) })}>↻ Girar</button>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-gray-600">Fondo:</span>
          {BGS.map((b) => (
            <button key={b.c} type="button" title={b.n} onClick={() => setV({ ...v, bg: b.c })}
              className={`h-7 w-7 rounded-full border-2 ${v.bg === b.c ? "border-doshi-600" : "border-gray-300"}`} style={{ background: b.c }} />
          ))}
          <span className="text-gray-400">(se ve si la foto no llena el cuadro)</span>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn-primary" disabled={!img || saving} onClick={save}>{saving ? <><Spinner />Guardando…</> : "Aplicar"}</button>
        </div>
      </div>
    </div>
  );
}
