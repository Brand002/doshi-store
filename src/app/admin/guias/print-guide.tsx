"use client";
import { createPortal } from "react-dom";
import type { GuideForm } from "@/lib/guides";
import { ShippingLabel } from "./shipping-label";

export type PrintJob = { id: number; g: GuideForm; tracking: string; createdAt: string } | null;

/**
 * Pone la guía en una zona que solo se ve al imprimir (10 × 15 cm) y abre el cuadro de impresión del navegador
 * en cuanto el código de barras está dibujado. Funciona en computador y celular, sin depender de visores de PDF.
 * La zona queda oculta en pantalla; se reemplaza en la siguiente impresión.
 */
export function PrintGuide({ job }: { job: PrintJob }) {
  if (!job || typeof document === "undefined") return null;
  return createPortal(
    <div id="print-root" aria-hidden>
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
