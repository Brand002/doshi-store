// PDF de 10 × 15 cm con código de barras vectorial (se genera en el navegador)
import type { GuideForm } from "@/lib/guides";
import { fdate, money, volKg } from "@/lib/guides";

async function buildGuidePdf(g: GuideForm, tracking: string, createdAt: Date | string) {
  const [{ jsPDF }, { default: JsBarcode }] = await Promise.all([import("jspdf"), import("jsbarcode")]);
  const doc = new jsPDF({ unit: "mm", format: [100, 150], orientation: "portrait" });
  const r = g.sender, d = g.recipient, p = g.pkg, L = 4, W = 92;
  doc.setLineWidth(0.6); doc.rect(2, 2, 96, 146);
  // encabezado
  doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text((r.nombre || "").toUpperCase().slice(0, 26), L, 9);
  doc.setFontSize(6.5); doc.text(`${g.carrier} · GUÍA DE ENVÍO`.toUpperCase(), L, 13);
  doc.setFillColor(0, 0, 0); doc.rect(68, 2, 30, 14, "F"); doc.setTextColor(255, 255, 255); doc.setFontSize(10);
  doc.text(g.service, 83, 10.5, { align: "center" }); doc.setTextColor(0, 0, 0);
  doc.line(2, 16, 98, 16);
  // código de barras
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  JsBarcode(svg, tracking, { format: "CODE128", displayValue: false, height: 100, width: 2, margin: 0, background: "transparent" });
  const total = parseFloat(svg.getAttribute("width") || "1"), bw = 84, bx = 8, by = 19, bh = 17, k = bw / total;
  doc.setFillColor(0, 0, 0); // el texto blanco del encabezado deja el relleno en blanco: las barras deben ir en negro
  svg.querySelectorAll("rect").forEach((rc) => {
    const w = parseFloat(rc.getAttribute("width") || "0");
    if (w > 0 && w < total) doc.rect(bx + parseFloat(rc.getAttribute("x") || "0") * k, by, w * k, bh, "F");
  });
  doc.setFont("courier", "bold"); doc.setFontSize(12); doc.text(tracking.split("").join(" "), 50, 41, { align: "center" });
  doc.line(2, 44, 98, 44);
  // remitente
  let y = 48; doc.setFont("helvetica", "bold"); doc.setFontSize(6); doc.text("REMITE", L, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(7.5);
  // Lo que el remitente dejó vacío sale como línea en blanco para escribir a mano
  const blank = (label: string, x: number, yy: number, x2: number) => {
    doc.setFontSize(6); doc.text(`${label}:`, x, yy); const lx = x + doc.getTextWidth(`${label}:`) + 1;
    doc.setLineWidth(0.2); doc.line(lx, yy + 0.4, x2, yy + 0.4); doc.setLineWidth(0.6); doc.setFontSize(7.5);
  };
  y += 3.5;
  if (r.nombre) doc.text(doc.splitTextToSize([r.nombre, r.doc].filter(Boolean).join(" · "), r.tel ? 62 : W)[0], L, y); else blank("Nombre", L, y, r.tel ? 62 : 66);
  if (r.tel) doc.text(`Tel ${r.tel}`, 96, y, { align: "right" }); else blank("Tel", 69, y, 96);
  y += 3.6;
  const addr = [r.dir, r.ciudad, r.depto, r.pais].filter(Boolean).join(", ");
  if (addr) { const al = doc.splitTextToSize(addr, W).slice(0, 2); doc.text(al, L, y); y += al.length * 3.2; } else { blank("Dirección", L, y, 96); y += 3.2; }
  y += 1;
  doc.setLineWidth(0.3); doc.line(2, y, 98, y); doc.setLineWidth(0.6);
  // destinatario
  y += 4; doc.setFont("helvetica", "bold"); doc.setFontSize(6); doc.text("DESTINATARIO", L, y);
  y += 5; doc.setFontSize(12); const nm = doc.splitTextToSize((d.nombre || "").toUpperCase(), W).slice(0, 2); doc.text(nm, L, y); y += nm.length * 5;
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
  doc.text(`${d.doc ? `C.C. ${d.doc} · ` : ""}Tel ${d.tel || "—"}`, L, y); y += 4;
  const dl = doc.splitTextToSize((d.dir || "") + (d.barrio ? ` — ${d.barrio}` : ""), W).slice(0, 3); doc.text(dl, L, y); y += dl.length * 3.8 + 1.5;
  doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  const cl = doc.splitTextToSize([d.ciudad, d.depto].filter(Boolean).join(" · ").toUpperCase(), W).slice(0, 2); doc.text(cl, L, y + 1); y += cl.length * 5.5;
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.text(d.pais || "", L, y + 1);
  doc.setFont("courier", "bold"); doc.setFontSize(12); const cpT = `CP ${d.cp || ""}`; const cw = doc.getTextWidth(cpT) + 4;
  doc.rect(L + 30, y - 3.5, cw, 6.5); doc.text(cpT, L + 32, y + 1.5);
  y += 6; doc.line(2, y, 98, y);
  // pesos
  const vol = volKg(p), fact = Math.max(+p.peso || 0, vol);
  const cells: [string, string][] = [["PESO", p.peso ? `${(+p.peso).toFixed(2)} kg` : "—"], ["VOL.", vol ? `${vol.toFixed(2)} kg` : "—"], ["FACTURABLE", fact ? `${fact.toFixed(2)} kg` : "—"], ["PIEZAS", String(p.piezas || 1)]];
  cells.forEach((c, i) => {
    const x = 2 + i * 24;
    if (i) { doc.setLineWidth(0.3); doc.line(x, y, x, y + 10); doc.setLineWidth(0.6); }
    doc.setFont("helvetica", "normal"); doc.setFontSize(6); doc.text(c[0], x + 2, y + 3.5);
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text(c[1], x + 2, y + 8);
  });
  y += 10; doc.line(2, y, 98, y);
  // contenido
  y += 4; doc.setFont("helvetica", "bold"); doc.setFontSize(6); doc.text("CONTENIDO", L, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(7.5);
  const extra = [g.orderRef ? `Pedido ${g.orderRef}` : "", g.notes ? `Obs: ${g.notes}` : ""].filter(Boolean).join("\n");
  const ct = doc.splitTextToSize(`${p.contenido || "—"} · Valor declarado ${money(p.valor, p.moneda)}${extra ? "\n" + extra : ""}`, W).slice(0, 5);
  doc.text(ct, L, y + 3.5);
  // pago y firma
  const py = 132; doc.line(2, py - 4, 98, py - 4);
  if (g.payment === "contraentrega") {
    doc.setFillColor(0, 0, 0); doc.rect(L, py - 2.5, 62, 7, "F"); doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.text(`CONTRAENTREGA · COBRAR ${money(g.codAmount, p.moneda)}`, L + 2, py + 2.3); doc.setTextColor(0, 0, 0);
  } else {
    doc.rect(L, py - 2.5, 22, 7); doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text("PAGADO", L + 3.5, py + 2.3);
  }
  doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.text(fdate(createdAt), 96, py + 2.3, { align: "right" });
  doc.setLineWidth(0.3); doc.line(2, py + 7, 98, py + 7); doc.setFontSize(6.5); doc.text("Recibí conforme:", L, py + 12.5); doc.line(25, py + 12.5, 94, py + 12.5);
  return doc;
}

/** Descarga el PDF de la guía */
export async function downloadGuidePdf(g: GuideForm, tracking: string, createdAt: Date | string) {
  const doc = await buildGuidePdf(g, tracking, createdAt);
  doc.save(`guia-${tracking}.pdf`);
}
