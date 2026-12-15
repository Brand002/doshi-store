"use client";
import { useEffect, useRef, useState } from "react";
import { FONTS, SIZES, fontCss, plainToRich, type FontKey, type Run, type RichLines } from "@/lib/rich-text";
import { HERO_TEXT_CLASS, runStyle } from "@/components/hero-banner";

/** Colores rápidos (la paleta de la marca + básicos) */
const SWATCHES = ["#ffffff", "#f5f3ff", "#ddd6fe", "#c4b5fd", "#a855f7", "#7c3aed", "#ec4899", "#f9a8d4", "#22d3ee", "#a3e635", "#facc15", "#fb923c", "#ef4444", "#111827"];

type Field = keyof typeof HERO_TEXT_CLASS;

/**
 * Editor de texto con formato para los textos del banner: seleccionas una palabra o letra y le cambias
 * el color, la tipografía, el tamaño, negrilla, cursiva o subrayado. Se ve con el mismo estilo del banner.
 */
export function RichEditor({ field, label, max, multiline, value, plain, onChange }: {
  field: Field; label: string; max: number; multiline: boolean;
  value: RichLines | null | undefined; plain: string;
  onChange: (lines: RichLines | null, plain: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const saved = useRef<Range | null>(null);
  const [len, setLen] = useState(plain.length);
  const [color, setColor] = useState("#ffffff");
  const [hint, setHint] = useState(false);

  // Contenido inicial (una sola vez): los trozos con su estilo
  useEffect(() => {
    const el = ref.current; if (!el) return;
    el.innerHTML = "";
    const lines = value?.length ? value : plainToRich(plain);
    lines.forEach((l, i) => {
      if (i > 0) el.appendChild(document.createElement("br"));
      for (const r of l) {
        const span = document.createElement("span");
        span.textContent = r.t;
        Object.assign(span.style, cssToDom(runStyle(r)));
        el.appendChild(span);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Guarda la selección (al tocar la barra de herramientas el foco se va del editor)
  useEffect(() => {
    const onSel = () => {
      const s = window.getSelection();
      if (s && s.rangeCount && ref.current?.contains(s.anchorNode)) saved.current = s.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, []);

  function emit() {
    const el = ref.current; if (!el) return;
    const lines = serialize(el);
    const text = lines.map((l) => l.map((r) => r.t).join("")).join("\n");
    setLen(text.length);
    const styled = lines.some((l) => l.some((r) => Object.keys(r).length > 1));
    onChange(text ? (styled ? lines : null) : null, text);
  }

  /** Aplica un estilo a lo seleccionado (lo envuelve en un span y quita ese mismo estilo de lo de adentro) */
  function apply(style: Partial<CSSStyleDeclaration>, props: (keyof CSSStyleDeclaration)[]) {
    const el = ref.current; const r = saved.current;
    if (!el || !r || r.collapsed || !el.contains(r.commonAncestorContainer)) { setHint(true); setTimeout(() => setHint(false), 2500); return; }
    const span = document.createElement("span");
    Object.assign(span.style, style);
    span.appendChild(r.extractContents());
    span.querySelectorAll<HTMLElement>("span,b,i,u,font,strong,em").forEach((n) => props.forEach((p) => n.style.removeProperty(String(p).replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()))));
    r.insertNode(span);
    const s = window.getSelection(); const nr = document.createRange(); nr.selectNodeContents(span);
    s?.removeAllRanges(); s?.addRange(nr); saved.current = nr.cloneRange();
    emit();
  }

  /** ¿Lo seleccionado ya tiene esta propiedad? (para negrilla/cursiva/subrayado como interruptor) */
  function selectionHas(test: (cs: CSSStyleDeclaration, n: Element) => boolean) {
    const r = saved.current; if (!r) return false;
    const n = r.startContainer.nodeType === 3 ? r.startContainer.parentElement : (r.startContainer as Element);
    return n ? test(getComputedStyle(n), n) : false;
  }

  const btn = "grid h-8 min-w-8 place-items-center rounded-lg border border-gray-200 bg-white px-2 text-sm font-bold text-gray-700 hover:border-doshi-400 hover:bg-doshi-50";
  const keep = (e: React.MouseEvent) => e.preventDefault(); // no quitar la selección al hacer clic en la barra

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="label mb-0">{label}</label>
        <span className={`text-xs ${len > max ? "font-bold text-red-600" : "text-gray-400"}`}>{len}/{max}</span>
      </div>
      {/* Barra de herramientas */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-t-xl border border-b-0 border-doshi-100 bg-doshi-50/60 p-2" onMouseDown={keep}>
        <select aria-label="Tipografía" className="h-8 max-w-[11rem] rounded-lg border border-gray-200 bg-white px-2 text-sm" defaultValue=""
          onChange={(e) => { const k = e.target.value as FontKey; if (k) apply({ fontFamily: fontCss(k) ?? "" }, ["fontFamily"]); e.target.value = ""; }}>
          <option value="" disabled>Tipografía…</option>
          {FONTS.map((f) => <option key={f.key} value={f.key} style={{ fontFamily: fontCss(f.key) }}>{f.label}</option>)}
        </select>
        <select aria-label="Tamaño" className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-sm" defaultValue=""
          onChange={(e) => { const s = Number(e.target.value); if (s) apply({ fontSize: s === 1 ? "" : `${s}em`, lineHeight: s > 1.2 ? "1.1" : "" }, ["fontSize", "lineHeight"]); e.target.value = ""; }}>
          <option value="" disabled>Tamaño…</option>
          {SIZES.map((s) => <option key={s} value={s}>{s === 1 ? "Normal" : `${Math.round(s * 100)}%`}</option>)}
        </select>
        <button type="button" className={btn} title="Negrilla" onMouseDown={keep}
          onClick={() => { const on = selectionHas((cs) => Number(cs.fontWeight) >= 700); apply({ fontWeight: on ? "400" : "800" }, ["fontWeight"]); }}><b>B</b></button>
        <button type="button" className={btn} title="Cursiva" onMouseDown={keep}
          onClick={() => { const on = selectionHas((cs) => cs.fontStyle === "italic"); apply({ fontStyle: on ? "normal" : "italic" }, ["fontStyle"]); }}><i>I</i></button>
        <button type="button" className={btn} title="Subrayado" onMouseDown={keep}
          onClick={() => { const on = selectionHas((_, n) => hasUnderline(n, ref.current!)); apply({ textDecoration: on ? "none" : "underline" }, ["textDecoration"]); }}><u>U</u></button>
        <span className="mx-1 h-6 w-px bg-gray-200" />
        <div className="flex flex-wrap items-center gap-1">
          {SWATCHES.map((c) => (
            <button key={c} type="button" title={c} onMouseDown={keep} onClick={() => apply({ color: c }, ["color"])}
              className="h-6 w-6 rounded-full border border-gray-300 shadow-sm hover:scale-110" style={{ background: c }} />
          ))}
          <label className="relative grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-dashed border-gray-400 text-xs" title="Otro color">
            🎨<input type="color" value={color} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={(e) => { setColor(e.target.value); apply({ color: e.target.value }, ["color"]); }} />
          </label>
        </div>
        <span className="mx-1 h-6 w-px bg-gray-200" />
        <button type="button" className={`${btn} text-xs font-semibold`} title="Quitar el formato de lo seleccionado" onMouseDown={keep}
          onClick={() => apply({ color: "", fontFamily: "", fontSize: "", fontWeight: "", fontStyle: "", textDecoration: "", lineHeight: "" }, ["color", "fontFamily", "fontSize", "fontWeight", "fontStyle", "textDecoration", "lineHeight"])}>Quitar formato</button>
      </div>
      {/* Área de texto con el estilo del banner */}
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline={multiline}
        aria-label={label}
        onInput={emit}
        onBlur={emit}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); if (multiline) { document.execCommand("insertLineBreak"); emit(); } }
        }}
        onPaste={(e) => { e.preventDefault(); const t = e.clipboardData.getData("text/plain"); document.execCommand("insertText", false, multiline ? t : t.replace(/\s*\n\s*/g, " ")); }}
        className={`min-h-[2.75rem] whitespace-pre-wrap break-words rounded-b-xl border border-doshi-100 bg-gradient-to-br from-doshi-800 to-doshi-950 px-4 py-3 text-white outline-none focus:ring-2 focus:ring-doshi-400 ${HERO_TEXT_CLASS[field]} ${field === "heroTitle" ? "text-2xl md:text-3xl" : field === "heroKicker" ? "text-sm" : "text-base"}`}
      />
      <p className={`mt-1 text-xs ${hint ? "font-semibold text-amber-700" : "text-gray-500"}`}>
        {hint ? "Primero selecciona con el mouse (o el dedo) la palabra o letras que quieres cambiar." : "Selecciona una palabra o letra y usa la barra: tipografía, tamaño, negrilla, color… Vacío = no sale."}
      </p>
    </div>
  );
}

/* ───────── Conversión del editor a datos ───────── */

const rgbToHex = (c: string) => {
  const m = c.match(/\d+(\.\d+)?/g); if (!m || m.length < 3) return undefined;
  return "#" + m.slice(0, 3).map((x) => Math.round(Number(x)).toString(16).padStart(2, "0")).join("");
};
function hasUnderline(n: Element | null, root: Element) {
  for (let e = n; e && e !== root; e = e.parentElement) if (getComputedStyle(e).textDecorationLine.includes("underline")) return true;
  return false;
}
function cssToDom(s: React.CSSProperties): Partial<CSSStyleDeclaration> {
  const o: Record<string, string> = {};
  for (const [k, v] of Object.entries(s)) if (v !== undefined && v !== null) o[k] = String(v);
  return o as Partial<CSSStyleDeclaration>;
}

/** Lee el editor (texto + estilos que se ven) y lo convierte en líneas de trozos */
function serialize(root: HTMLElement): RichLines {
  const base = getComputedStyle(root);
  const baseColor = rgbToHex(base.color), baseWeight = Number(base.fontWeight), baseSize = parseFloat(base.fontSize);
  const baseFont = base.fontFamily.split(",")[0].replace(/["']/g, "").trim();
  const lines: RichLines = [[]];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      const t = (node.textContent ?? "").replace(/ /g, " ").replace(/\n/g, "");
      if (!t) return;
      const el = node.parentElement!; const cs = getComputedStyle(el);
      const run: Run = { t };
      const c = rgbToHex(cs.color); if (c && c !== baseColor) run.c = c;
      const fam = cs.fontFamily.split(",")[0].replace(/["']/g, "").trim();
      if (fam !== baseFont) { const f = FONTS.find((x) => x.family === fam); if (f) run.f = f.key; }
      const size = parseFloat(cs.fontSize) / baseSize; if (Math.abs(size - 1) > 0.02) run.s = Math.round(size * 100) / 100;
      const w = Number(cs.fontWeight); if (w !== baseWeight) run.b = w >= 600;
      if (cs.fontStyle === "italic" && base.fontStyle !== "italic") run.i = true;
      if (hasUnderline(el, root)) run.u = true;
      const line = lines[lines.length - 1];
      const prev = line[line.length - 1];
      if (prev && sameStyle(prev, run)) prev.t += t; else line.push(run);
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    if (el.tagName === "BR") { lines.push([]); return; }
    const block = el !== root && /^(DIV|P)$/.test(el.tagName);
    if (block && lines[lines.length - 1].length) lines.push([]);
    el.childNodes.forEach(walk);
  };
  root.childNodes.forEach(walk);
  while (lines.length > 1 && !lines[lines.length - 1].length) lines.pop();
  return lines.filter((l, i) => l.length || i < lines.length - 1);
}
const sameStyle = (a: Run, b: Run) => a.c === b.c && a.f === b.f && a.s === b.s && a.b === b.b && a.i === b.i && a.u === b.u;
