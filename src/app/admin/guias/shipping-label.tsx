"use client";
import { useEffect, useRef } from "react";
import type { GuideForm } from "@/lib/guides";
import { fdate, money, volKg } from "@/lib/guides";

/** Etiqueta 10 × 15 cm en blanco y negro, como sale en una impresora térmica. Se actualiza mientras se escribe. */
export function ShippingLabel({ g, tracking, createdAt, onReady }: { g: GuideForm; tracking: string; createdAt: Date | string; onReady?: () => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const r = g.sender, d = g.recipient, p = g.pkg;
  const vol = volKg(p), fact = Math.max(+p.peso || 0, vol);
  const city = [d.ciudad, d.depto].filter(Boolean).join(" · ");

  useEffect(() => {
    let alive = true;
    import("jsbarcode").then(({ default: JsBarcode }) => {
      if (!alive || !svg.current) return;
      try {
        JsBarcode(svg.current, tracking || "PK", { format: "CODE128", displayValue: false, height: 56, width: 2, margin: 0, background: "transparent" });
        svg.current.setAttribute("preserveAspectRatio", "none");
      } catch { /* código inválido: se deja vacío */ }
      onReady?.();
    });
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracking]);

  const cell = "border-r border-black px-1.5 py-1 last:border-r-0";
  return (
    <div className="guide-label mx-auto grid aspect-[2/3] w-full max-w-[380px] grid-rows-[auto_auto_auto_1fr_auto_auto_auto_auto] border-2 border-black bg-white font-[Arial,Helvetica,sans-serif] text-[10.5px] leading-tight text-black">
      <div className="flex items-stretch justify-between border-b-2 border-black">
        <div className="px-2 py-1.5 text-sm font-extrabold uppercase">
          {r.nombre || "\u00a0"}
          <small className="block text-[9px] font-semibold tracking-wider">{g.carrier} · GUÍA DE ENVÍO</small>
        </div>
        <div className="flex items-center bg-black px-2.5 text-[15px] font-extrabold text-white">{g.service}</div>
      </div>
      <div className="border-b-2 border-black px-2.5 pb-1 pt-2 text-center">
        <svg ref={svg} className="block h-14 w-full" />
        <div className="mt-0.5 font-mono text-[15px] font-semibold tracking-[.12em]">{tracking}</div>
      </div>
      <div className="border-b border-black px-2.5 py-1.5">
        <div className="text-[8.5px] font-extrabold uppercase tracking-widest">Remite</div>
        {/* Lo que no se llenó sale como línea en blanco para escribir a mano */}
        <div className="flex gap-2">
          <span className="min-w-0 flex-1">{r.nombre || <Blank label="Nombre" />}</span>
          <span className="shrink-0">{r.tel ? `Tel ${r.tel}` : <Blank label="Tel" w="w-20" />}</span>
        </div>
        {r.doc && <div>{r.doc}</div>}
        <div className="text-gray-600">{[r.dir, r.ciudad, r.depto, r.pais].filter(Boolean).join(", ") || <Blank label="Dirección" />}</div>
      </div>
      <div className="grid content-start gap-0.5 border-b-2 border-black px-2.5 py-2">
        <div className="text-[8.5px] font-extrabold uppercase tracking-widest">Destinatario</div>
        <div className="text-sm font-extrabold uppercase">{d.nombre || "Nombre del destinatario"}</div>
        <div>{d.doc && `C.C. ${d.doc} · `}Tel {d.tel || "—"}</div>
        <div>{d.dir || "Dirección"}{d.barrio && ` — ${d.barrio}`}</div>
        <div className="mt-1 text-[15px] font-extrabold uppercase">{city || "Ciudad"}</div>
        <div>{d.pais} <span className="ml-1 inline-block border-2 border-black px-1.5 font-mono text-sm font-extrabold">CP {d.cp || "——————"}</span></div>
      </div>
      <div className="grid grid-cols-4 border-b-2 border-black">
        <div className={cell}>Peso<b className="block text-xs">{p.peso ? `${(+p.peso).toFixed(2)} kg` : "—"}</b></div>
        <div className={cell}>Vol.<b className="block text-xs">{vol ? `${vol.toFixed(2)} kg` : "—"}</b></div>
        <div className={cell}>Facturable<b className="block text-xs">{fact ? `${fact.toFixed(2)} kg` : "—"}</b></div>
        <div className={cell}>Piezas<b className="block text-xs">{p.piezas || 1}</b></div>
      </div>
      <div className="border-b border-black px-2.5 py-1.5">
        <div className="text-[8.5px] font-extrabold uppercase tracking-widest">Contenido</div>
        {p.contenido || "—"} · Valor declarado {money(p.valor, p.moneda)}
        {g.orderRef && <><br /><span className="text-gray-600">Pedido {g.orderRef}</span></>}
        {g.notes && <><br /><span className="text-gray-600">Obs: {g.notes}</span></>}
      </div>
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
        {g.payment === "contraentrega"
          ? <span className="bg-black px-2 py-0.5 text-xs font-extrabold text-white">CONTRAENTREGA · COBRAR {money(g.codAmount, p.moneda)}</span>
          : <span className="border-2 border-black px-2 py-px text-xs font-extrabold">PAGADO</span>}
        <span>{fdate(createdAt)}</span>
      </div>
      <div className="flex justify-between gap-2 border-t border-black px-2.5 pb-2 pt-1.5 text-[9px]">
        <span>Recibí conforme:</span><span className="ml-2 flex-1 border-b border-black" />
      </div>
    </div>
  );
}

/** Espacio en blanco con línea para llenar a mano */
function Blank({ label, w = "flex-1" }: { label: string; w?: string }) {
  return <span className="inline-flex w-full items-end gap-1 text-[9px] text-gray-500">{label}:<span className={`${w} mb-[2px] inline-block border-b border-black`} /></span>;
}
