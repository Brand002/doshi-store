"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { saveAppearanceAction } from "@/app/actions/brand";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { BrandImage, DoshiMark, Logo } from "@/components/logo";
import type { BrandInfo } from "@/components/brand-context";
import { PLACES, USE_LABEL, resolveImage, type Appearance, type BrandImages, type Place, type PlaceCfg, type Slot, type Texts, type Use } from "@/lib/appearance";

type Theme = "light" | "dark";
type Key = `${Slot}_${Theme}`;
const SLOTS: { id: Slot; title: string; help: string }[] = [
  { id: "main", title: "Logo principal", help: "Tu logo completo (puede traer el nombre). Ideal para el encabezado y el comprobante." },
  { id: "icon", title: "Ícono / mascota", help: "Imagen cuadrada: símbolo o mascota. Ideal para el chat, la pestaña y los productos sin foto." },
];
const BG: Record<Theme, { page: string; card: string; text: string; muted: string; border: string }> = {
  light: { page: "#faf7ff", card: "#ffffff", text: "#240a4d", muted: "#6b7280", border: "#ede4ff" },
  dark: { page: "#0f0a1f", card: "#18122a", text: "#ede4ff", muted: "#a1a1aa", border: "#2e2248" },
};

export function AppearanceForm({ initial }: { initial: BrandInfo }) {
  const [state, action] = useFormState(saveAppearanceAction, undefined);
  const [app, setApp] = useState<Appearance>(initial.appearance);
  const [files, setFiles] = useState<Partial<Record<Key, string>>>({}); // vistas previas de archivos elegidos
  const [removed, setRemoved] = useState<Set<Key>>(new Set());
  const [theme, setTheme] = useState<Theme>("light");
  const inputs = useRef<Partial<Record<Key, HTMLInputElement | null>>>({});

  // Al guardar, el servidor manda la página nueva: se limpian los archivos elegidos
  useEffect(() => {
    if (state?.ok) { setFiles({}); setRemoved(new Set()); Object.values(inputs.current).forEach((i) => { if (i) i.value = ""; }); }
  }, [state?.at, state?.ok]);
  useEffect(() => { setApp(initial.appearance); }, [initial.appearance]);

  const images: BrandImages = useMemo(() => {
    const pick = (s: Slot, t: Theme) => files[`${s}_${t}`] ?? (removed.has(`${s}_${t}`) ? null : initial.images[s][t]);
    return { main: { light: pick("main", "light"), dark: pick("main", "dark") }, icon: { light: pick("icon", "light"), dark: pick("icon", "dark") } };
  }, [files, removed, initial.images]);
  const brand: BrandInfo = { images, appearance: app };

  const setPlace = (p: Place, v: Partial<PlaceCfg>) => setApp((a) => ({ ...a, places: { ...a.places, [p]: { ...a.places[p], ...v } } }));
  const setText = (k: keyof Texts, v: string) => setApp((a) => ({ ...a, texts: { ...a.texts, [k]: v } }));
  const pickFile = (k: Key, f: File | undefined) => {
    setFiles((x) => { if (x[k]) URL.revokeObjectURL(x[k]!); const n = { ...x }; if (f) n[k] = URL.createObjectURL(f); else delete n[k]; return n; });
    if (f) setRemoved((r) => { const n = new Set(r); n.delete(k); return n; });
  };
  const removeImg = (k: Key) => { pickFile(k, undefined); if (inputs.current[k]) inputs.current[k]!.value = ""; setRemoved((r) => new Set(r).add(k)); };

  return (
    <form action={action} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <input type="hidden" name="appearance" value={JSON.stringify(app)} />
      {[...removed].map((k) => <input key={k} type="hidden" name="remove" value={k} />)}

      <div className="min-w-0 space-y-6">
        {/* 1. Imágenes */}
        <section className="card space-y-4 p-5">
          <div><h2 className="text-lg font-black text-doshi-950">1. Imágenes</h2>
            <p className="text-sm text-gray-500">Cada una puede tener versión para modo claro y para modo oscuro (opcional: si falta, se usa la otra). PNG con fondo transparente, máx. 2 MB.</p></div>
          <div className="grid gap-4 lg:grid-cols-2">
            {SLOTS.map((s) => (
              <div key={s.id} className="space-y-3 rounded-xl border border-gray-200 p-4">
                <div><p className="font-black">{s.title}</p><p className="text-xs text-gray-500">{s.help}</p></div>
                <div className="grid grid-cols-2 gap-3">
                  {(["light", "dark"] as const).map((t) => {
                    const k = `${s.id}_${t}` as Key;
                    const src = images[s.id][t];
                    return (
                      <div key={t} className="space-y-1.5">
                        <p className="text-xs font-bold">{t === "light" ? "☀️ Modo claro" : "🌙 Modo oscuro"}</p>
                        <div className="grid h-24 place-items-center rounded-lg border p-2" style={{ background: BG[t].card, borderColor: BG[t].border }}>
                          {src ? <img src={src} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-center text-[11px]" style={{ color: BG[t].muted }}>{t === "dark" && images[s.id].light ? "Usa la del modo claro" : "Sin imagen"}</span>}
                        </div>
                        <label className="btn-secondary w-full cursor-pointer !py-1.5 text-xs">
                          {src ? "Cambiar" : "Subir"}
                          <input ref={(el) => { inputs.current[k] = el; }} type="file" name={k} accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pickFile(k, e.target.files?.[0])} />
                        </label>
                        {src && <button type="button" onClick={() => removeImg(k)} className="w-full text-xs font-semibold text-red-600 hover:underline">Quitar</button>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Dónde sale cada uno */}
        <section className="card space-y-4 p-5">
          <div><h2 className="text-lg font-black text-doshi-950">2. Dónde sale cada logo y de qué tamaño</h2>
            <p className="text-sm text-gray-500">Si eliges una imagen que no has subido, se usa la otra; si no hay ninguna, la mascota Doshi original.</p></div>
          <div className="divide-y">
            {PLACES.map((p) => {
              const c = app.places[p.id];
              const uses: Use[] = ["main", "icon", "default", ...(p.none ? (["none"] as Use[]) : [])];
              return (
                <div key={p.id} className="grid gap-3 py-4 md:grid-cols-[220px_minmax(0,1fr)]">
                  <div><p className="font-bold">{p.title}</p><p className="text-xs text-gray-500">{p.where}</p></div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {uses.map((u) => (
                        <button key={u} type="button" onClick={() => setPlace(p.id, { use: u })}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${c.use === u ? "border-doshi-600 bg-doshi-600 text-white" : "border-gray-200 text-gray-700 hover:border-doshi-300"}`}>{USE_LABEL[u]}</button>
                      ))}
                    </div>
                    {p.unit && c.use !== "none" && (
                      <div className="flex items-center gap-3">
                        <span className="w-14 text-xs text-gray-500">Tamaño</span>
                        <input type="range" min={p.min} max={p.max} value={c.size} onChange={(e) => setPlace(p.id, { size: +e.target.value })} className="flex-1 accent-doshi-600" />
                        <span className="w-16 text-right font-mono text-xs font-bold">{c.size} {p.unit}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-4">
                      {p.name && c.use !== "none" && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={c.showName !== false} onChange={(e) => setPlace(p.id, { showName: e.target.checked })} className="accent-doshi-600" /> Mostrar el nombre de la tienda al lado</label>}
                      {p.mobile && c.use !== "none" && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(c.mobile)} onChange={(e) => setPlace(p.id, { mobile: e.target.checked })} className="accent-doshi-600" /> Mostrar también en celular</label>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. Textos */}
        <section className="card space-y-4 p-5">
          <div><h2 className="text-lg font-black text-doshi-950">3. Textos</h2><p className="text-sm text-gray-500">Deja un campo vacío para que no salga.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Nombre (parte 1)</label><input value={app.texts.nameA} onChange={(e) => setText("nameA", e.target.value)} maxLength={30} className="input" /></div>
            <div><label className="label">Nombre (parte 2, en color)</label><input value={app.texts.nameB} onChange={(e) => setText("nameB", e.target.value)} maxLength={30} className="input" /></div>
          </div>
          <p className="-mt-2 text-xs text-gray-500">También es el nombre de la pestaña del navegador.</p>
          <div><label className="label">Portada · texto pequeño de arriba</label><input value={app.texts.heroKicker} onChange={(e) => setText("heroKicker", e.target.value)} maxLength={60} className="input" /></div>
          <div><label className="label">Portada · título</label><input value={app.texts.heroTitle} onChange={(e) => setText("heroTitle", e.target.value)} maxLength={80} className="input" /></div>
          <div><label className="label">Portada · descripción</label><textarea value={app.texts.heroText} onChange={(e) => setText("heroText", e.target.value)} maxLength={300} rows={2} className="input" /></div>
          <div><label className="label">Pie de página · descripción</label><textarea value={app.texts.footerText} onChange={(e) => setText("footerText", e.target.value)} maxLength={300} rows={2} className="input" /></div>
          <div><label className="label">Nombre del asistente del chat</label><input value={app.texts.chatName} onChange={(e) => setText("chatName", e.target.value)} maxLength={30} className="input" /><p className="mt-1 text-xs text-gray-500">Sale como “{app.texts.chatName || "Doshi"} · Asistente”.</p></div>
        </section>

        <div className="card sticky bottom-3 z-10 flex flex-wrap items-center gap-3 p-4 shadow-lg">
          <SubmitButton className="btn-primary" pendingText="Guardando…">Guardar apariencia</SubmitButton>
          <button type="button" className="btn-ghost" onClick={() => { setApp(initial.appearance); setFiles({}); setRemoved(new Set()); Object.values(inputs.current).forEach((i) => { if (i) i.value = ""; }); }}>Descartar cambios</button>
          <button type="submit" name="reset" value="all" className="btn-ghost ml-auto text-red-600" onClick={(e) => { if (!confirm("¿Volver todo a como venía? Se borran tus logos, textos y tamaños.")) e.preventDefault(); }}>Volver a lo original</button>
          <div className="w-full"><FormMessage state={state} /></div>
        </div>
      </div>

      {/* Vista previa */}
      <aside className="space-y-3 xl:sticky xl:top-4">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-doshi-950">Vista previa</h2>
          <div className="flex rounded-full bg-gray-100 p-1 text-xs font-bold">
            {(["light", "dark"] as const).map((t) => <button key={t} type="button" onClick={() => setTheme(t)} className={`rounded-full px-3 py-1 ${theme === t ? "bg-white text-doshi-800 shadow" : "text-gray-500"}`}>{t === "light" ? "☀️ Claro" : "🌙 Oscuro"}</button>)}
          </div>
        </div>
        <Preview brand={brand} theme={theme} />
      </aside>
    </form>
  );
}

function Label({ children, c }: { children: React.ReactNode; c: string }) {
  return <p className="mb-1 text-[10px] font-black uppercase tracking-wider" style={{ color: c }}>{children}</p>;
}

function Preview({ brand, theme }: { brand: BrandInfo; theme: Theme }) {
  const c = BG[theme];
  const t = brand.appearance.texts;
  const fav = resolveImage(brand.appearance.places.favicon.use, brand.images);
  const favSrc = typeof fav === "object" ? (theme === "dark" ? fav.dark : fav.light) : null;
  return (
    <div className="space-y-3 rounded-2xl p-3 text-sm" style={{ background: c.page, color: c.text }}>
      <div>
        <Label c={c.muted}>Pestaña del navegador</Label>
        <div className="flex w-56 items-center gap-2 rounded-t-lg px-3 py-1.5 text-xs" style={{ background: c.card }}>
          {fav === "default" ? <DoshiMark className="h-4 w-4" /> : favSrc ? <img src={favSrc} alt="" className="h-4 w-4 object-contain" /> : null}
          <span className="truncate">{`${t.nameA}${t.nameB ? " " + t.nameB : ""}`}</span>
        </div>
      </div>
      <div>
        <Label c={c.muted}>Encabezado</Label>
        <div className="flex min-h-14 items-center gap-3 overflow-hidden rounded-xl border px-3 py-2" style={{ background: c.card, borderColor: c.border }}>
          <Logo brand={brand} forceTheme={theme} />
          <span className="ml-auto h-7 flex-1 rounded-full border" style={{ borderColor: c.border, maxWidth: 120 }} />
        </div>
      </div>
      <div>
        <Label c={c.muted}>Portada</Label>
        <div className="flex items-center justify-between gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-doshi-700 via-doshi-600 to-doshi-500 p-4 text-white">
          <div className="min-w-0">
            {t.heroKicker && <p className="text-[10px] font-bold uppercase tracking-widest text-doshi-200">{t.heroKicker}</p>}
            {t.heroTitle && <p className="text-lg font-black leading-tight">{t.heroTitle}</p>}
            {t.heroText && <p className="mt-1 line-clamp-3 text-[11px] text-doshi-100">{t.heroText}</p>}
          </div>
          <div className="origin-right scale-[0.6]"><BrandImage place="hero" brand={brand} forceTheme={theme} className="drop-shadow-xl" /></div>
        </div>
        <p className="mt-1 text-[10px]" style={{ color: c.muted }}>La imagen de la portada se ve aquí al 60% de su tamaño real.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label c={c.muted}>Producto sin foto</Label>
          <div className="grid aspect-square place-items-center rounded-xl bg-gradient-to-br from-doshi-100 via-doshi-50 to-pink-50">
            <BrandImage place="placeholder" brand={brand} forceTheme={theme} className="opacity-90" />
          </div>
        </div>
        <div>
          <Label c={c.muted}>Páginas (ingresar…)</Label>
          <div className="flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border" style={{ background: c.card, borderColor: c.border }}>
            <div className="origin-center scale-75"><BrandImage place="pages" brand={brand} forceTheme={theme} /></div>
            <p className="text-xs font-black">¡Hola de nuevo!</p>
          </div>
        </div>
      </div>
      <div>
        <Label c={c.muted}>Chat</Label>
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 rounded-full bg-doshi-600 py-1.5 pl-1.5 pr-3 text-xs font-bold text-white">
            <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-white"><BrandImage place="chat" brand={brand} forceTheme={theme} /></span>¿Te ayudo?
          </span>
          <span className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-doshi-700 to-doshi-500 px-2 py-1.5 text-white">
            <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-white"><BrandImage place="chat" brand={brand} forceTheme={theme} /></span>
            <span className="text-xs font-black">{t.chatName || "Doshi"} · Asistente</span>
          </span>
        </div>
      </div>
      <div>
        <Label c={c.muted}>Pie de página</Label>
        <div className="space-y-1 rounded-xl border p-3" style={{ background: c.card, borderColor: c.border }}>
          <Logo place="footer" brand={brand} forceTheme={theme} />
          {t.footerText && <p className="text-xs" style={{ color: c.muted }}>{t.footerText}</p>}
        </div>
      </div>
    </div>
  );
}
