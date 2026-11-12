"use client";
import { createPortal } from "react-dom";
import type { GuideForm } from "@/lib/guides";
import { ShippingLabel } from "./shipping-label";

export type PrintJob = { id: number; g: GuideForm; tracking: string; createdAt: string } | null;

/** Tamaños de papel soportados. La etiqueta se diseña a 100 × 150 mm y se escala (zoom) al papel elegido. */
export const PAPER_SIZES = {
  "4x6": { label: "Etiqueta 4×6\" (térmica, 101,6×152,4 mm)", page: "4in 6in", w: 101.6, h: 152.4, margin: 0 },
  "100x150": { label: "Etiqueta 10×15 cm (100×150 mm)", page: "100mm 150mm", w: 100, h: 150, margin: 0 },
  "4x4": { label: "Etiqueta 4×4\" (101,6×101,6 mm, reducida)", page: "4in 4in", w: 101.6, h: 101.6, margin: 0 },
  carta: { label: "Hoja carta completa (impresora normal)", page: "letter portrait", w: 215.9, h: 279.4, margin: 8 },
  a4: { label: "Hoja A4 completa (impresora normal)", page: "A4 portrait", w: 210, h: 297, margin: 8 },
} as const;
export type PaperSize = keyof typeof PAPER_SIZES;
export const DEFAULT_PAPER: PaperSize = "4x6";
const KEY = "doshi_print_paper";

export function loadPaper(): PaperSize {
  try { const v = localStorage.getItem(KEY); if (v && v in PAPER_SIZES) return v as PaperSize; } catch { /* sin almacenamiento */ }
  return DEFAULT_PAPER;
}
export function savePaper(p: PaperSize) {
  try { localStorage.setItem(KEY, p); } catch { /* sin almacenamiento */ }
}

/** Calcula cuánto escalar la etiqueta (100×150 mm) para que llene el papel sin deformarse. */
function fit(size: PaperSize) {
  const s = PAPER_SIZES[size];
  const w = s.w - s.margin * 2, h = s.h - s.margin * 2;
  const zoom = Math.min(w / 100, h / 150) * 0.995; // un pelo menos para que nunca salte a una segunda hoja
  return { ...s, zoom, offsetX: (w - 100 * zoom) / 2 + s.margin, offsetY: (h - 150 * zoom) / 2 + s.margin };
}

/**
 * Pone la guía en una zona que solo se ve al imprimir, con el tamaño de página del papel elegido,
 * y abre el cuadro de impresión del navegador en cuanto el código de barras está dibujado.
 */
export function PrintGuide({ job, paper = DEFAULT_PAPER }: { job: PrintJob; paper?: PaperSize }) {
  if (!job || typeof document === "undefined") return null;
  const f = fit(paper);
  const css = `@media print {
  @page { size: ${f.page}; margin: 0; }
  #print-root { width: ${f.w}mm; height: ${f.h}mm; overflow: hidden; padding: ${f.offsetY.toFixed(2)}mm 0 0 ${f.offsetX.toFixed(2)}mm !important; }
  #print-root .guide-label { zoom: ${f.zoom.toFixed(4)}; }
}`;
  return createPortal(
    <div id="print-root" aria-hidden>
      <style>{css}</style>
      <ShippingLabel
        key={job.id}
        g={job.g}
        tracking={job.tracking}
        createdAt={job.createdAt}
        onReady={() => setTimeout(() => window.print(), 150)}
      />
    </div>,
    document.body,
  );
}
