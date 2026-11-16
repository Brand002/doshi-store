"use client";
import { useEffect, useRef, useState } from "react";

export type ImageSpec = {
  formato?: "post" | "historia"; titulo: string; subtitulo?: string; precio_texto?: string; insignia?: string; cupon?: string;
  imagen?: string | null; producto?: string | null;
};

const SIZE = { post: [1080, 1080], historia: [1080, 1920] } as const;

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

/** Mascota Doshi dibujada (si el producto no tiene foto) */
function drawDoshi(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save(); ctx.translate(cx - 32 * s, cy - 33 * s); ctx.scale(s, s);
  const p = (d: string, fill: string) => { ctx.fillStyle = fill; ctx.fill(new Path2D(d)); };
  p("M14 22 L18 8 L27 17 Q32 15 37 17 L46 8 L50 22 Q58 32 54 44 Q48 58 32 58 Q16 58 10 44 Q6 32 14 22Z", "#8540f5");
  p("M18 12 L20.5 19 L24 16Z M46 12 L43.5 19 L40 16Z", "#d9c6ff");
  ctx.fillStyle = "#240a4d"; ctx.beginPath(); ctx.ellipse(24, 36, 3.6, 4.4, 0, 0, 7); ctx.ellipse(40, 36, 3.6, 4.4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(25.2, 34.4, 1.3, 0, 7); ctx.arc(41.2, 34.4, 1.3, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(249,168,212,.8)"; ctx.beginPath(); ctx.ellipse(18, 44, 3.5, 2, 0, 0, 7); ctx.ellipse(46, 44, 3.5, 2, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#240a4d"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(29, 43); ctx.quadraticCurveTo(32, 46, 35, 43); ctx.stroke();
  ctx.restore();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/); const lines: string[] = []; let cur = "";
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export async function drawPromo(canvas: HTMLCanvasElement, spec: ImageSpec) {
  const [W, H] = SIZE[spec.formato ?? "post"];
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const story = H > W;
  // Fondo degradado Doshi + puntitos
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#5f1dbd"); g.addColorStop(0.55, "#8540f5"); g.addColorStop(1, "#ec4899");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,.07)";
  for (let y = 30; y < H; y += 70) for (let x = (y / 70) % 2 ? 30 : 65; x < W; x += 70) { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }

  // ── Medir primero los textos para que nunca se salgan de la imagen ──
  const F = story
    ? { title: 96, titleLH: 104, sub: 50, subLH: 62, chip: 56, chipH: 96, brandY: 200, foot: 40, footY: 90, top: 300 }
    : { title: 70, titleLH: 78, sub: 36, subLH: 46, chip: 40, chipH: 70, brandY: 100, foot: 26, footY: 34, top: 150 };
  ctx.font = `900 ${F.title}px Nunito, Arial, sans-serif`;
  const titleLines = wrap(ctx, spec.titulo, W - 140).slice(0, 2);
  ctx.font = `700 ${F.sub}px Nunito, Arial, sans-serif`;
  const subLines = spec.subtitulo ? wrap(ctx, spec.subtitulo, W - 180).slice(0, story ? 3 : 2) : [];
  const chips = [spec.precio_texto, spec.cupon ? `Cupón ${spec.cupon}` : null].filter(Boolean) as string[];
  const textH = 50 + titleLines.length * F.titleLH + subLines.length * F.subLH + (chips.length ? F.chipH + 40 : 0);
  const bottomReserve = F.footY + F.foot + 20; // pie con medios de pago

  // Tarjeta blanca con la foto: ocupa el espacio que sobra
  const cardX = 80, cardW = W - 160, cardY = F.top;
  const cardH = Math.max(story ? 600 : 380, H - cardY - textH - bottomReserve - 20);
  ctx.save(); ctx.shadowColor = "rgba(36,10,77,.35)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16;
  roundRect(ctx, cardX, cardY, cardW, cardH, 48); ctx.fillStyle = "#fff"; ctx.fill(); ctx.restore();
  let drew = false;
  if (spec.imagen) {
    try {
      const img = await loadImg(spec.imagen);
      const pad = 30, bw = cardW - pad * 2, bh = cardH - pad * 2, k = Math.max(bw / img.width, bh / img.height); // cubre el recuadro
      ctx.save(); roundRect(ctx, cardX + pad, cardY + pad, bw, bh, 32); ctx.clip();
      ctx.drawImage(img, cardX + pad + (bw - img.width * k) / 2, cardY + pad + (bh - img.height * k) / 2, img.width * k, img.height * k); ctx.restore();
      drew = true;
    } catch { /* sin foto: se dibuja la mascota */ }
  }
  if (!drew) {
    ctx.fillStyle = "#f6f1ff"; roundRect(ctx, cardX + 30, cardY + 30, cardW - 60, cardH - 60, 32); ctx.fill();
    drawDoshi(ctx, W / 2, cardY + cardH / 2, Math.min(cardH, cardW) / 100);
  }
  // Insignia
  if (spec.insignia) {
    ctx.font = `900 ${story ? 64 : 52}px Nunito, Arial, sans-serif`; const tw = ctx.measureText(spec.insignia).width;
    ctx.save(); ctx.translate(cardX + cardW - 30, cardY + 10); ctx.rotate(0.12);
    roundRect(ctx, -tw - 64, -20, tw + 64, story ? 110 : 92, 46); ctx.fillStyle = "#ec4899"; ctx.fill();
    ctx.fillStyle = "#fff"; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(spec.insignia, -32, story ? 36 : 27); ctx.restore();
  }
  // Marca arriba
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#fff";
  ctx.font = `900 ${story ? 46 : 40}px Nunito, Arial, sans-serif`; ctx.fillText("DOSHI STORE 🐾", W / 2, F.brandY);
  // Título y subtítulo
  let y = cardY + cardH + 40 + F.title * 0.85;
  ctx.font = `900 ${F.title}px Nunito, Arial, sans-serif`;
  for (const l of titleLines) { ctx.fillText(l, W / 2, y); y += F.titleLH; }
  y -= F.titleLH - F.subLH;
  if (subLines.length) {
    ctx.font = `700 ${F.sub}px Nunito, Arial, sans-serif`; ctx.fillStyle = "rgba(255,255,255,.92)";
    for (const l of subLines) { ctx.fillText(l, W / 2, y); y += F.subLH; }
  }
  // Precio y cupón (debajo del último renglón, sin encimarse)
  if (chips.length) {
    const top = y - F.subLH * 0.55 + 24;
    ctx.font = `900 ${F.chip}px Nunito, Arial, sans-serif`; ctx.textBaseline = "middle";
    const widths = chips.map((c) => ctx.measureText(c).width + 60); const total = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 20;
    let x = (W - total) / 2;
    chips.forEach((c, i) => {
      roundRect(ctx, x, top, widths[i], F.chipH, F.chipH / 2);
      ctx.fillStyle = i === 0 ? "#fff" : "#240a4d"; ctx.fill();
      ctx.fillStyle = i === 0 ? "#5f1dbd" : "#fff"; ctx.fillText(c, x + widths[i] / 2, top + F.chipH / 2 + 2); x += widths[i] + 20;
    });
    ctx.textBaseline = "alphabetic";
  }
  ctx.font = `700 ${F.foot}px Nunito, Arial, sans-serif`; ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillText("Pagos con PSE · Tarjetas · Nequi · Envíos a toda Colombia", W / 2, H - F.footY);
}

export function PromoImageCard({ spec }: { spec: ImageSpec }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { if (ref.current) drawPromo(ref.current, spec).then(() => setReady(true)).catch(() => setReady(true)); }, [spec]);
  function download() {
    const a = document.createElement("a");
    a.download = `doshi-${(spec.titulo || "promo").toLowerCase().replace(/[^a-z0-9]+/gi, "-").slice(0, 30)}-${spec.formato ?? "post"}.png`;
    a.href = ref.current!.toDataURL("image/png"); a.click();
  }
  return (
    <div className="w-full max-w-[260px] space-y-2 rounded-2xl border border-doshi-100 bg-white p-2">
      <canvas ref={ref} className={`w-full rounded-xl ${ready ? "" : "animate-pulse bg-doshi-100"}`} style={{ aspectRatio: spec.formato === "historia" ? "9/16" : "1/1" }} />
      <div className="flex items-center justify-between gap-2 px-1 pb-1">
        <span className="text-[11px] font-semibold text-gray-500">{spec.formato === "historia" ? "Historia 1080×1920" : "Post 1080×1080"}</span>
        <button type="button" onClick={download} disabled={!ready} className="btn-primary px-3 py-1.5 text-xs">⬇️ Descargar</button>
      </div>
    </div>
  );
}
