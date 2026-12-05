import "server-only";
import { randomBytes } from "node:crypto";

export function newReference() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `DOSHI-${ymd}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

/**
 * Referencia de cada intento de pago en Wompi: la del pedido + un sufijo aleatorio (DOSHI-20261205-AB12CD34-7F3A).
 * Wompi no acepta dos transacciones con la misma referencia, así que cada vez que se abre la pantalla de pago
 * se usa una nueva; el número de pedido no cambia.
 */
export const paymentReference = (orderRef: string) => `${orderRef}-${randomBytes(2).toString("hex").toUpperCase()}`;

/** Número de pedido a partir de la referencia de un intento de pago (o la misma, si no tiene sufijo). */
export const orderReferenceOf = (txRef: string) => (/^DOSHI-\d{8}-[0-9A-F]{8}-[0-9A-F]{4}$/.test(txRef) ? txRef.slice(0, -5) : txRef);
