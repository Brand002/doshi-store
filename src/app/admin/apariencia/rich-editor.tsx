"use client";
import { useEffect, useRef, useState } from "react";
import { FONTS, OUTLINES, SHADOWS, SIZES, effectShadow, fontCss, plainToRich, type FontKey, type Run, type RichLines } from "@/lib/rich-text";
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
  const [hint, setHint] = useState<string | null>(null);
  const [cur, setCur] = useState<{ font: string; size: string }>({ font: "", size: "" });
  const [shColor, setShColor] = useState("#000000");
  const [olColor, setOlColor] = useState("#000000");
  const shTouched = useRef(false);

  /** Cambia el color de la sombra/contorno ya aplicados en lo seleccionado (o en todo el campo si no hay selección) */
  function recolor(effect: "sh" | "o", attr: "shc" | "oc", color: string) {
    const el = ref.current; if (!el) return;
    const r = saved.current; const all = !r || r.collapsed || !el.contains(r.commonAncestorContainer);
    let changed = false;
    el.querySelectorAll<HTMLElement>(`[data-${effect}]`).forEach((n) => {
      if (n.dataset[effect] === "none") return;
      if (all || r!.intersectsNode(n) || n.contains(r!.commonAncestorContainer)) { n.dataset[attr] = color; changed = true; }
    });
    if (changed) { refreshEffects(el); emit(); }
  }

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
        if (r.sh) { span.dataset.sh = r.sh; if (r.shc) span.dataset.shc = r.shc; }
        if (r.o) { span.dataset.o = String(r.o); if (r.oc) span.dataset.oc = r.oc; }
        el.appendChild(span);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Guarda la selección (al tocar la barra de herramientas el foco se va del editor)
  useEffect(() => {
    const onSel = () => {
      const s = window.getSelection();
      if (s && s.rangeCount && ref.current?.contains(s.anchorNode)) {
        saved.current = s.getRangeAt(0).cloneRange();
        // Muestra la tipografía y el tamaño de donde está el cursor
        const n = s.anchorNode?.nodeType === 3 ? s.anchorNode.parentElement : (s.anchorNode as Element | null);
        if (n && ref.current) {
          const cs = getComputedStyle(n), base = getComputedStyle(ref.current);
          const fam = cs.fontFamily.split(",")[0].replace(/["']/g, "").trim();
          const size = Math.round((parseFloat(cs.fontSize) / parseFloat(base.fontSize)) * 100) / 100;
          setCur({ font: FONTS.find((f) => f.family === fam)?.key ?? "", size: String(SIZES.reduce((a, b) => (Math.abs(b - size) < Math.abs(a - size) ? b : a), 1)) });
        }
      }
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
  function apply(style: Partial<CSSStyleDeclaration>, props: (keyof CSSStyleDeclaration)[], data?: Record<string, string | null>) {
    const el = ref.current; if (!el) return;
    let r = saved.current;
    // Sin nada seleccionado: se aplica a todo el texto
    if (!r || r.collapsed || !el.contains(r.commonAncestorContainer)) {
      if (!el.textContent) return;
      r = document.createRange(); r.selectNodeContents(el);
      setHint("Se aplicó a todo el texto. Para cambiar solo una parte, selecciónala primero."); setTimeout(() => setHint(null), 3500);
    }
    const span = document.createElement("span");
    Object.assign(span.style, style);
    if (data) for (const [k, v] of Object.entries(data)) if (v !== null) span.dataset[k] = v;
    span.appendChild(r.extractContents());
    span.querySelectorAll<HTMLElement>("span,b,i,u,font,strong,em").forEach((n) => {
      props.forEach((p) => n.style.removeProperty(String(p).replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())));
      if (data) for (const k of Object.keys(data)) delete n.dataset[k];
    });
    r.insertNode(span);
    refreshEffects(el);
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
  // No quitar la selección al hacer clic en la barra; pero los menús y selectores de color deben abrirse normalmente
  const keep = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("select,input,label,option")) return;
    e.preventDefault();
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="label mb-0">{label}</label>
        <span className={`text-xs ${len > max ? "font-bold text-red-600" : "text-gray-400"}`}>{len}/{max}</span>
      </div>
      {/* Barra de herramientas */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-t-xl border border-b-0 border-doshi-100 bg-doshi-50/60 p-2" onMouseDown={keep}>
        <select aria-label="Tipografía" className="h-8 max-w-[12rem] rounded-lg border border-gray-200 bg-white px-2 text-sm" value={cur.font}
          onChange={(e) => { const k = e.target.value as FontKey; setCur((c) => ({ ...c, font: k })); if (k) apply({ fontFamily: k === "nunito" ? "" : fontCss(k) ?? "" }, ["fontFamily"]); }}>
          <option value="" disabled>Tipografía…</option>
          {FONTS.map((f) => <option key={f.key} value={f.key} style={{ fontFamily: fontCss(f.key) }}>{f.label}</option>)}
        </select>
        <select aria-label="Tamaño" className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-sm" value={cur.size}
          onChange={(e) => { const s = Number(e.target.value); setCur((c) => ({ ...c, size: e.target.value })); if (s) apply({ fontSize: s === 1 ? "" : `${s}em`, lineHeight: s > 1.2 ? "1.1" : "" }, ["fontSize", "lineHeight"]); }}>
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
        <select aria-label="Sombra" className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-sm" value=""
          onChange={(e) => { const v = e.target.value; if (v) apply({}, [], v === "none" ? { sh: "none", shc: null } : { sh: v, shc: v === "glow" && !shTouched.current ? null : shColor }); }}>
          <option value="" disabled>Sombra…</option>
          <option value="none">Sin sombra</option>
          {SHADOWS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <label className="relative grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-gray-300 text-[10px] font-bold" title="Color de la sombra" style={{ background: shColor, color: "#fff" }}>
          S<input type="color" value={shColor} onChange={(e) => { shTouched.current = true; setShColor(e.target.value); recolor("sh", "shc", e.target.value); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        <select aria-label="Contorno" className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-sm" value=""
          onChange={(e) => { const v = e.target.value; if (v) apply({}, [], v === "none" ? { o: "none", oc: null } : { o: v, oc: olColor }); }}>
          <option value="" disabled>Contorno…</option>
          <option value="none">Sin contorno</option>
          {OUTLINES.map((o) => <option key={o.w} value={o.w}>{o.label}</option>)}
        </select>
        <label className="relative grid h-7 w-7 cursor-pointer place-items-center rounded-full border-[3px] bg-white text-[10px] font-bold" title="Color del contorno" style={{ borderColor: olColor, color: olColor }}>
          C<input type="color" value={olColor} onChange={(e) => { setOlColor(e.target.value); recolor("o", "oc", e.target.value); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        <span className="mx-1 h-6 w-px bg-gray-200" />
        <button type="button" className={`${btn} text-xs font-semibold`} title="Quitar el formato de lo seleccionado" onMouseDown={keep}
          onClick={() => apply({ color: "", fontFamily: "", fontSize: "", fontWeight: "", fontStyle: "", textDecoration: "", lineHeight: "" }, ["color", "fontFamily", "fontSize", "fontWeight", "fontStyle", "textDecoration", "lineHeight"], { sh: "none", shc: null, o: "none", oc: null })}>Quitar formato</button>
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
        {hint ?? "Selecciona una palabra o letra y usa la barra (tipografía, tamaño, color, sombra, contorno…). Sin seleccionar nada, se aplica a todo el texto. Vacío = no sale."}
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
      const fx = effectsOf(el, root);
      if (fx.sh) { run.sh = fx.sh as Run["sh"]; if (fx.shc) run.shc = fx.shc; }
      if (fx.o) { run.o = Number(fx.o) as Run["o"]; if (fx.oc) run.oc = fx.oc; }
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
const sameStyle = (a: Run, b: Run) => a.c === b.c && a.f === b.f && a.s === b.s && a.b === b.b && a.i === b.i && a.u === b.u
  && a.sh === b.sh && a.shc === b.shc && a.o === b.o && a.oc === b.oc;

/** Sombra y contorno que le tocan a un elemento (el más cercano que los define; "none" = quitado) */
function effectsOf(el: Element | null, root: Element) {
  let sh: string | undefined, shc: string | undefined, o: string | undefined, oc: string | undefined, gotSh = false, gotO = false;
  for (let e = el as HTMLElement | null; e && e !== root; e = e.parentElement) {
    if (!gotSh && e.dataset?.sh) { gotSh = true; if (e.dataset.sh !== "none") { sh = e.dataset.sh; shc = e.dataset.shc; } }
    if (!gotO && e.dataset?.o) { gotO = true; if (e.dataset.o !== "none") { o = e.dataset.o; oc = e.dataset.oc; } }
  }
  return { sh, shc, o, oc };
}

/** Recalcula la sombra/contorno visibles de cada parte (se combinan en un solo text-shadow) */
function refreshEffects(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("span").forEach((s) => {
    const fx = effectsOf(s, root);
    s.style.textShadow = effectShadow({ sh: fx.sh, shc: fx.shc, o: fx.o ? Number(fx.o) : undefined, oc: fx.oc }) ?? "none";
  });
}
