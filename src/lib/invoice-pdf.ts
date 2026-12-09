import "server-only";
import { jsPDF } from "jspdf";
import type { InvoiceData } from "@/db";
import { INVOICE_LOGO } from "@/lib/invoice-logo";
import { paymentLabel } from "@/lib/invoices";

/* Comprobante de compra en PDF (estilo "kawaii" de Doshi Store). Se genera en el servidor, tamaño carta. */

type RGB = [number, number, number];
const PURPLE: RGB = [133, 64, 245];
const PURPLE_2: RGB = [180, 124, 255];
const LILAC: RGB = [246, 240, 255];
const LINE: RGB = [233, 221, 255];
const INK: RGB = [29, 21, 48];
const GRAY: RGB = [122, 114, 141];
const GREEN: RGB = [21, 128, 61];

const money = (n: number) => "$" + Math.round(n).toLocaleString("es-CO").replace(/,/g, ".");
const longDate = (iso: string | null | undefined) =>
  new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeStyle: "short", timeZone: "America/Bogota" }).format(iso ? new Date(iso) : new Date());
const shortDate = (iso: string | null | undefined) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" }).format(iso ? new Date(iso) : new Date()).replace(".", "");
// Las fuentes estándar del PDF no traen emojis ni algunos símbolos: se dejan solo caracteres seguros
const clean = (s: string | null | undefined) =>
  (s ?? "").replace(/[−–—]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E -ÿ]/g, "").replace(/\s+/g, " ").trim();

export type PdfLogo = { dataUrl?: string; fmt?: "PNG" | "JPEG"; w?: number; h?: number; size?: number }; // size en mm

export function buildInvoicePdf(inv: { number: string; issuedAt: Date; data: InvoiceData }, logo?: PdfLogo | null) {
  const d = inv.data;
  const doc = new jsPDF({ unit: "mm", format: "letter" }); // 215.9 × 279.4
  const W = 215.9, H = 279.4, M = 12, CX = W / 2;
  const L = M + 12, R = W - M - 12; // márgenes internos de la tarjeta
  doc.setProperties({ title: `Comprobante ${inv.number}`, subject: `Pedido ${d.reference}`, author: d.seller.name, creator: "Doshi Store" });

  const fill = (c: RGB) => doc.setFillColor(...c);
  const stroke = (c: RGB) => doc.setDrawColor(...c);
  const color = (c: RGB) => doc.setTextColor(...c);
  const font = (style: "normal" | "bold", size: number) => { doc.setFont("helvetica", style); doc.setFontSize(size); };

  const page = () => {
    fill([250, 247, 255]); doc.rect(0, 0, W, H, "F");
    fill([255, 255, 255]); stroke(LINE); doc.setLineWidth(0.6);
    doc.roundedRect(M, M, W - 2 * M, H - 2 * M, 8, 8, "FD");
  };
  const footer = () => {
    font("normal", 7.5); color(GRAY);
    const note = [
      `Comprobante de compra emitido por ${clean(d.seller.name)}${d.seller.legalId ? ` (${clean(d.seller.legalId)})` : ""}${d.seller.taxNote ? ` - ${clean(d.seller.taxNote)}` : ""}.`,
      "Este documento no reemplaza la factura electrónica de venta.",
      `Consulta este comprobante cuando quieras en Mis pedidos · ${clean(d.seller.site)} · ${clean(d.seller.email)}`,
    ];
    note.forEach((t, i) => doc.text(t, CX, H - M - 14 + i * 4, { align: "center" }));
  };

  page();
  let y = M + 8;

  /* Encabezado: logo, gracias y estado */
  const box = Math.min(40, Math.max(12, logo?.size ?? 21)); // tamaño elegido en Apariencia (mm)
  const lr = Math.max(14, box / 2 + 3.5), cy = y + lr - 1; // radio del círculo del logo
  fill([239, 230, 255]); doc.circle(CX, cy, lr, "F");
  if (logo?.dataUrl && logo.fmt && logo.w && logo.h) {
    // Logo subido por el admin: cabe en el círculo sin deformarse
    const r = Math.min(box / logo.w, box / logo.h);
    const w = logo.w * r, h = logo.h * r;
    doc.addImage(logo.dataUrl, logo.fmt, CX - w / 2, cy - h / 2, w, h);
  } else doc.addImage(INVOICE_LOGO, "PNG", CX - box / 2, cy - box / 2, box, box);
  y += 2 * lr + 7;
  font("bold", 21); color(PURPLE); doc.text("¡Gracias por tu compra!", CX, y, { align: "center" });
  y += 6.5;
  font("normal", 10.5); color(GRAY); doc.text(`Comprobante de compra · ${clean(d.seller.name)}`, CX, y, { align: "center" });
  y += 5;
  // Chip verde "Pago aprobado" con un visto dibujado
  const chipW = 40;
  fill([220, 252, 231]); doc.roundedRect(CX - chipW / 2, y, chipW, 7.5, 3.75, 3.75, "F");
  stroke(GREEN); doc.setLineWidth(0.6);
  doc.line(CX - 15, y + 3.9, CX - 13.6, y + 5.2); doc.line(CX - 13.6, y + 5.2, CX - 11.2, y + 2.4);
  font("bold", 9.5); color(GREEN); doc.text("Pago aprobado", CX + 3.5, y + 5.2, { align: "center" });
  y += 13;

  /* Comprobante · Pedido · Fecha */
  fill(LILAC); doc.roundedRect(L, y, R - L, 16, 5, 5, "F");
  const meta: [string, string][] = [["Comprobante", inv.number], ["Pedido", d.reference], ["Fecha", shortDate(d.payment.paidAt ?? inv.issuedAt.toISOString())]];
  const colW = (R - L) / 3;
  meta.forEach(([k, v], i) => {
    const x = L + 7 + i * colW;
    font("normal", 9); color(INK); doc.text(k, x, y + 6);
    font("bold", 11); color(PURPLE); doc.text(clean(v), x, y + 11.8);
  });
  y += 22;

  /* Cliente y dirección (recuadros punteados) */
  const boxW = (R - L - 5) / 2;
  const addr = [d.address.line, [d.address.city, d.address.department].filter(Boolean).join(", "), [d.address.country, d.address.postalCode ? `CP ${d.address.postalCode}` : ""].filter(Boolean).join(" · ")].map(clean).filter(Boolean);
  font("normal", 9.5);
  const leftLines = [clean(d.customer.document), clean(d.customer.email), clean(d.customer.phone)].filter(Boolean)
    .flatMap((t) => doc.splitTextToSize(t, boxW - 10) as string[]);
  const rightLines = addr.flatMap((t) => doc.splitTextToSize(t, boxW - 10) as string[]);
  const boxH = Math.max(26, 14 + Math.max(leftLines.length + 1, rightLines.length) * 4.6);
  stroke([214, 196, 255]); doc.setLineWidth(0.5); doc.setLineDashPattern([1.5, 1.2], 0);
  doc.roundedRect(L, y, boxW, boxH, 5, 5, "S");
  doc.roundedRect(L + boxW + 5, y, boxW, boxH, 5, 5, "S");
  doc.setLineDashPattern([], 0);
  font("bold", 10); color(PURPLE); doc.text("Para", L + 5, y + 7); doc.text("Enviamos a", L + boxW + 10, y + 7);
  font("bold", 9.5); color(INK); doc.text(clean(d.customer.name), L + 5, y + 12.5);
  font("normal", 9.5);
  leftLines.forEach((t, i) => doc.text(t, L + 5, y + 17.1 + i * 4.6));
  rightLines.forEach((t, i) => doc.text(t, L + boxW + 10, y + 12.5 + i * 4.6));
  y += boxH + 9;

  /* Productos */
  const cQty = L + (R - L) * 0.58, cPrice = L + (R - L) * 0.8;
  const header = () => {
    font("bold", 9.5); color(PURPLE);
    doc.text("Producto", L + 2, y); doc.text("Cant.", cQty, y, { align: "center" });
    doc.text("Precio", cPrice, y, { align: "right" }); doc.text("Total", R - 2, y, { align: "right" });
    stroke([239, 230, 255]); doc.setLineWidth(0.7); doc.line(L, y + 2.5, R, y + 2.5);
    y += 3;
  };
  header();
  for (const it of d.items) {
    font("normal", 10.5);
    const name = doc.splitTextToSize(clean(it.name), cQty - L - 14) as string[];
    const rowH = 6 + name.length * 4.6 + (it.size ? 4 : 0);
    if (y + rowH > H - M - 75) { footer(); doc.addPage(); page(); y = M + 16; header(); }
    color(INK); name.forEach((t, i) => doc.text(t, L + 2, y + 6.5 + i * 4.6));
    if (it.size) { font("normal", 8.5); color(GRAY); doc.text(`Talla: ${clean(it.size)}`, L + 2, y + 6.5 + name.length * 4.6); }
    font("normal", 10.5); color(INK);
    doc.text(String(it.quantity), cQty, y + 6.5, { align: "center" });
    doc.text(money(it.price), cPrice, y + 6.5, { align: "right" });
    doc.text(money(it.price * it.quantity), R - 2, y + 6.5, { align: "right" });
    y += rowH;
    stroke([226, 214, 255]); doc.setLineWidth(0.3); doc.setLineDashPattern([1, 1], 0); doc.line(L, y, R, y); doc.setLineDashPattern([], 0);
  }

  /* Totales */
  y += 8;
  const TL = R - 78;
  const tline = (k: string, v: string, c: RGB = INK) => { font("normal", 10.5); color(INK); doc.text(k, TL + 2, y); color(c); doc.text(v, R - 2, y, { align: "right" }); y += 6; };
  tline("Subtotal", money(d.subtotal));
  if (d.discount > 0) tline(d.couponCode ? `Cupón ${clean(d.couponCode)}` : "Descuento", `-${money(d.discount)}`, [22, 163, 74]);
  tline("Envío", d.shipping ? money(d.shipping) : "Gratis");
  // "Total pagado" en una píldora con degradado morado
  const py = y - 1, ph = 13, pw = R - TL, rad = 5, steps = 60;
  fill(PURPLE); doc.roundedRect(TL, py, rad * 2.2, ph, rad, rad, "F");
  fill(PURPLE_2); doc.roundedRect(R - rad * 2.2, py, rad * 2.2, ph, rad, rad, "F");
  const sx = TL + rad, sw = pw - 2 * rad;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    fill(PURPLE.map((v, k) => Math.round(v + (PURPLE_2[k] - v) * t)) as RGB);
    doc.rect(sx + (sw * i) / steps, py, sw / steps + 0.15, ph, "F");
  }
  font("bold", 13); color([255, 255, 255]);
  doc.text("Total pagado", TL + 5, py + 8.6); doc.text(money(d.total), R - 5, py + 8.6, { align: "right" });
  y = py + ph + 5.5;
  font("normal", 8.5); color(GRAY);
  const pay = [paymentLabel(d.payment.method), d.payment.transactionId ? `Ref. ${clean(d.payment.transactionId)}` : ""].filter(Boolean).join(" · ");
  doc.text(pay, R - 2, y, { align: "right" });
  y += 4.5;
  doc.text(`Pagado el ${longDate(d.payment.paidAt ?? inv.issuedAt.toISOString())}`, R - 2, y, { align: "right" });

  /* Cierre */
  font("bold", 11.5); color(PURPLE);
  const ty = Math.min(Math.max(y + 16, H - M - 34), H - M - 24);
  doc.text("Hecho con cariño en Girardot", CX - 3, ty, { align: "center" });
  // corazoncito dibujado (las fuentes del PDF no traen emojis)
  const hx = CX - 3 + doc.getTextWidth("Hecho con cariño en Girardot") / 2 + 4, hy = ty - 2.4;
  fill(PURPLE); doc.circle(hx - 1, hy - 0.6, 1.15, "F"); doc.circle(hx + 1, hy - 0.6, 1.15, "F");
  doc.triangle(hx - 2.1, hy - 0.2, hx + 2.1, hy - 0.2, hx, hy + 2.2, "F");
  footer();

  return new Uint8Array(doc.output("arraybuffer"));
}
