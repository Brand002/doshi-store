"use client";
import { useEffect, useRef, useState } from "react";
import type { DayPoint } from "@/lib/analytics";

const C_GUEST = "#8540f5"; // sin cuenta (morado Doshi)
const C_MEMBER = "#ec4899"; // con sesión (rosado)

const label = (d: string, long = false) => {
  const dt = new Date(`${d}T12:00:00`);
  return dt.toLocaleDateString("es-CO", long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });
};

/** Visitantes únicos por día: barras apiladas (con sesión / sin cuenta), tooltip al pasar o tocar y tabla */
export function VisitsChart({ series }: { series: DayPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  // El ancho real del contenedor (así el texto de los ejes se ve del mismo tamaño en celular y computador)
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 200, padL = 28, padR = 22, padB = 22, padT = 8;
  const max = Math.max(4, ...series.map((s) => s.visitors));
  const step = Math.pow(10, Math.floor(Math.log10(max))) * (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 2 : 1);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const bw = (W - padL - padR) / series.length;
  const barW = Math.max(3, Math.min(28, bw - 4));
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / top);
  const fit = Math.max(1, Math.floor((W - padL) / 64)); // cuántas fechas caben sin chocar
  const every = Math.max(1, Math.ceil(series.length / fit));
  const h = hover !== null ? series[hover] : null;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-gray-600">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_GUEST }} />Visitantes sin cuenta</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_MEMBER }} />Clientes con sesión</span>
      </div>
      <div ref={box} className="relative">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block" role="img" aria-label="Visitantes únicos por día" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-gray-200" strokeWidth={1} />
              <text x={padL - 6} y={y(t) + 3} textAnchor="end" className="fill-gray-400 text-[10px]">{t}</text>
            </g>
          ))}
          {series.map((s, i) => {
            const x = padL + i * bw + (bw - barW) / 2;
            const guests = s.visitors - s.members;
            const yG = y(guests), yAll = y(s.visitors), base = y(0);
            const gap = s.members > 0 && guests > 0 ? 2 : 0;
            return (
              <g key={s.day} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} className="cursor-pointer">
                <rect x={padL + i * bw} y={padT} width={bw} height={H - padT - padB} fill="transparent" />
                {hover === i && <rect x={padL + i * bw} y={padT} width={bw} height={H - padT - padB} className="fill-doshi-50" />}
                {guests > 0 && <rect x={x} y={yG} width={barW} height={Math.max(1, base - yG)} rx={s.members > 0 ? 0 : 3} fill={C_GUEST} />}
                {s.members > 0 && <rect x={x} y={yAll} width={barW} height={Math.max(1, yG - yAll - gap)} rx={3} fill={C_MEMBER} />}
                {i % every === (series.length - 1) % every && (
                  <text x={x + barW / 2} y={H - 6} textAnchor="middle" className="fill-gray-500 text-[10px]">{label(s.day)}</text>
                )}
              </g>
            );
          })}
        </svg>
        {h && (
          <div className="pointer-events-none absolute top-0 rounded-xl border bg-white px-3 py-2 text-xs shadow-lg dark:bg-[#18122a]"
            style={{ left: Math.min(Math.max(0, padL + (hover! + 0.5) * bw - 90), W - 180), width: 180 }}>
            <p className="font-black text-gray-900 first-letter:uppercase dark:text-gray-100">{label(h.day, true)}</p>
            <p className="mt-1 flex justify-between"><span>Visitantes únicos</span><b>{h.visitors}</b></p>
            <p className="flex justify-between"><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: C_MEMBER }} />Con sesión</span><b>{h.members}</b></p>
            <p className="flex justify-between"><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: C_GUEST }} />Sin cuenta</span><b>{h.visitors - h.members}</b></p>
            <p className="flex justify-between text-gray-500"><span>Páginas vistas</span><span>{h.views}</span></p>
            <p className="flex justify-between text-gray-500"><span>Cuentas nuevas</span><span>{h.signups}</span></p>
          </div>
        )}
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer font-bold text-doshi-700">Ver tabla</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full">
            <thead className="bg-gray-50"><tr><th className="th">Día</th><th className="th text-right">Visitantes</th><th className="th text-right">Con sesión</th><th className="th text-right">Páginas</th><th className="th text-right">Cuentas nuevas</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {[...series].reverse().map((s) => (
                <tr key={s.day}><td className="td">{label(s.day)}</td><td className="td text-right font-bold">{s.visitors}</td><td className="td text-right">{s.members}</td><td className="td text-right">{s.views}</td><td className="td text-right">{s.signups}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
