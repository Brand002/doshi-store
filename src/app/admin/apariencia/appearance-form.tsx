"use client";
import { encodeFormFiles } from "@/lib/upload-client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { saveAppearanceAction } from "@/app/actions/brand";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { BrandImage, ChatMark, DoshiMark, Logo } from "@/components/logo";
import type { BrandInfo } from "@/components/brand-context";
import { PLACES, imageLabel, placeKey, resolveImage, type Appearance, type BrandImages, type Frame, type ImgKey, type Place, type PlaceCfg, type Texts, type Use } from "@/lib/appearance";

type Theme = "light" | "dark";
type Key = `${ImgKey}_${Theme}`;
const ALL_KEYS: ImgKey[] = ["main", "icon", ...PLACES.map((p) => placeKey(p.id))];
const SLOTS: { id: ImgKey; title: string; help: string }[] = [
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
    const pick = (k: ImgKey, t: Theme) => files[`${k}_${t}`] ?? (removed.has(`${k}_${t}`) ? null : initial.images[k]?.[t] ?? null);
    const out: BrandImages = {};
    for (const k of ALL_KEYS) { const light = pick(k, "light"), dark = pick(k, "dark"); if (light || dark) out[k] = { light, dark }; }
    return out;
  }, [files, removed, initial.images]);
  const slotProps = { images, inputs, pickFile: (k: Key, f?: File) => pickFile(k, f), removeImg: (k: Key) => removeImg(k) };
  const brand: BrandInfo = { images, appearance: app };

  const setPlace = (p: Place, v: Partial<PlaceCfg>) => setApp((a) => ({ ...a, places: { ...a.places, [p]: { ...a.places[p], ...v } } }));
  const setText = (k: keyof Texts, v: string) => setApp((a) => ({ ...a, texts: { ...a.texts, [k]: v } }));
  const pickFile = (k: Key, f: File | undefined) => {
    setFiles((x) => { if (x[k]) URL.revokeObjectURL(x[k]!); const n = { ...x }; if (f) n[k] = URL.createObjectURL(f); else delete n[k]; return n; });
    if (f) setRemoved((r) => { const n = new Set(r); n.delete(k); return n; });
  };
  const removeImg = (k: Key) => { pickFile(k, undefined); if (inputs.current[k]) inputs.current[k]!.value = ""; setRemoved((r) => new Set(r).add(k)); };

  return (
    <form action={async (fd) => action(await encodeFormFiles(fd))} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <input type="hidden" name="appearance" value={JSON.stringify(app)} />
      {[...removed].map((k) => <input key={k} type="hidden" name="remove" value={k} />)}

      <div className="min-w-0 space-y-6">
        {/* 1. Imágenes */}
        <section className="card space-y-4 p-5">
          <div><h2 className="text-lg font-black text-doshi-950">1. Imágenes</h2>
            <p className="text-sm text-gray-500">Las dos imágenes generales de la marca. Cada lugar de abajo puede usar estas u otra distinta. Versión para modo oscuro opcional (si falta, se usa la clara). PNG con fondo transparente, máx. 2 MB.</p></div>
          <div className="grid gap-4 lg:grid-cols-2">
            {SLOTS.map((sl) => <ImageSlots key={sl.id} k={sl.id} title={sl.title} help={sl.help} {...slotProps} />)}
          </div>
        </section>

        {/* 2. Dónde sale cada uno */}
        <section className="card space-y-4 p-5">
          <div><h2 className="text-lg font-black text-doshi-950">2. Dónde sale cada logo y de qué tamaño</h2>
            <p className="text-sm text-gray-500">En cada lugar elige cualquier imagen ya subida o sube una nueva solo para ese lugar (con su versión para modo oscuro). Las que subas aparecen también en las galerías de los demás lugares.</p></div>
          <div className="divide-y">
            {PLACES.map((p) => {
              const c = app.places[p.id];
              const own = placeKey(p.id);
              return (
                <div key={p.id} className="grid gap-3 py-4 md:grid-cols-[220px_minmax(0,1fr)]">
                  <div><p className="font-bold">{p.title}</p><p className="text-xs text-gray-500">{p.where}</p></div>
                  <div className="space-y-2">
                    <ImagePicker place={p.id} use={c.use} allowNone={Boolean(p.none)} images={images}
                      onPick={(u) => setPlace(p.id, { use: u })}
                      onUpload={() => { setPlace(p.id, { use: own }); inputs.current[`${own}_light` as Key]?.click(); }} />
                    {/* Imagen de este lugar: versión clara y oscura (los campos existen siempre para poder subir desde la galería) */}
                    <div className={c.use === own ? "" : "hidden"}>
                      <ImageSlots k={own} title={`Imagen de ${p.title.toLowerCase()}`} help="Puedes usarla también en otros lugares desde su galería." compact {...slotProps} />
                    </div>
                    {p.frame && c.use !== "none" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-14 text-xs text-gray-500">Marco</span>
                        {([["circle", "Círculo"], ["rounded", "Redondeado"], ["none", "Sin marco"]] as [Frame, string][]).map(([f, l]) => (
                          <button key={f} type="button" onClick={() => setPlace(p.id, { frame: f })} className={`rounded-full border px-3 py-1 text-xs font-semibold ${(c.frame ?? "circle") === f ? "border-doshi-600 bg-doshi-50 text-doshi-800" : "border-gray-200 text-gray-600"}`}>{l}</button>
                        ))}
                        {c.frame !== "none" && (
                          <label className="flex items-center gap-1.5 text-xs text-gray-600">Color
                            <input type="color" value={c.frameColor ?? "#ffffff"} onChange={(e) => setPlace(p.id, { frameColor: e.target.value })} className="h-7 w-9 cursor-pointer rounded border border-gray-200 bg-transparent p-0.5" />
                          </label>
                        )}
                      </div>
                    )}
                    {p.unit && c.use !== "none" && (
                      <div className="flex items-center gap-3">
                        <span className="w-14 text-xs text-gray-500">{p.frame ? "Logo" : "Tamaño"}</span>
                        <input type="range" min={p.min} max={p.max} value={c.size} onChange={(e) => setPlace(p.id, { size: +e.target.value })} className="flex-1 accent-doshi-600" />
                        <span className="w-16 text-right font-mono text-xs font-bold">{c.size} {p.unit}</span>
                      </div>
                    )}
                    {p.frame && c.frame !== "none" && c.use !== "none" && <p className="text-[11px] text-gray-500">Más pequeño el logo = marco más grueso ({100 - c.size}% de grosor). Al 100% no se ve el marco.</p>}
                    <div className="flex flex-wrap gap-4">
                      {p.box && c.use !== "none" && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={c.box !== false} onChange={(e) => setPlace(p.id, { box: e.target.checked })} className="accent-doshi-600" /> Recuadro blanco detrás (si lo quitas, se usa la versión para modo oscuro)</label>}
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
  const fav = resolveImage("favicon", brand.appearance.places.favicon.use, brand.images);
  const adminBox = brand.appearance.places.admin.box !== false;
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
        <Label c={c.muted}>Panel del administrador</Label>
        <div className="w-56 rounded-xl p-3" style={{ background: "#240a4d" }}>
          {adminBox
            ? <div className="overflow-hidden rounded-xl px-3 py-2" style={{ background: c.card }}><Logo place="admin" brand={brand} forceTheme={theme} /></div>
            : <div className="overflow-hidden py-1"><Logo place="admin" brand={brand} forceTheme="dark" /></div>}
          <p className="mt-2 text-xs text-doshi-200">▸ Resumen · Pedidos…</p>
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
            <ChatMark box={36} brand={brand} forceTheme={theme} />¿Te ayudo?
          </span>
          <span className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-doshi-700 to-doshi-500 px-2 py-1.5 text-white">
            <ChatMark box={40} brand={brand} forceTheme={theme} />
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

/** Subir / cambiar / quitar una imagen en sus dos versiones (modo claro y oscuro) */
function ImageSlots({ k, title, help, compact = false, images, inputs, pickFile, removeImg }: {
  k: ImgKey; title: string; help: string; compact?: boolean; images: BrandImages;
  inputs: React.MutableRefObject<Partial<Record<Key, HTMLInputElement | null>>>;
  pickFile: (k: Key, f?: File) => void; removeImg: (k: Key) => void;
}) {
  return (
    <div className={`space-y-3 rounded-xl border border-gray-200 ${compact ? "bg-gray-50 p-3" : "p-4"}`}>
      <div><p className={compact ? "text-xs font-black" : "font-black"}>{title}</p><p className="text-xs text-gray-500">{help}</p></div>
      <div className="grid grid-cols-2 gap-3">
        {(["light", "dark"] as const).map((t) => {
          const key = `${k}_${t}` as Key;
          const src = images[k]?.[t] ?? null;
          return (
            <div key={t} className="space-y-1.5">
              <p className="text-xs font-bold">{t === "light" ? "☀️ Modo claro" : "🌙 Modo oscuro"}</p>
              <div className={`flex ${compact ? "h-16" : "h-24"} items-center justify-center overflow-hidden rounded-lg border p-2`} style={{ background: BG[t].card, borderColor: BG[t].border }}>
                {src ? <img src={src} alt="" className="h-full w-full object-contain" /> : <span className="text-center text-[11px]" style={{ color: BG[t].muted }}>{t === "dark" && images[k]?.light ? "Usa la del modo claro" : "Sin imagen"}</span>}
              </div>
              <label className="btn-secondary w-full cursor-pointer !py-1.5 text-xs">
                {src ? "Cambiar" : "Subir"}
                <input ref={(el) => { inputs.current[key] = el; }} type="file" name={key} accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pickFile(key, e.target.files?.[0])} />
              </label>
              {src && <button type="button" onClick={() => removeImg(key)} className="w-full text-xs font-semibold text-red-600 hover:underline">Quitar</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Galería de un lugar: cualquier imagen ya subida, subir una nueva, la mascota original o nada */
function ImagePicker({ place, use, allowNone, images, onPick, onUpload }: {
  place: Place; use: Use; allowNone: boolean; images: BrandImages; onPick: (u: Use) => void; onUpload: () => void;
}) {
  const own = placeKey(place);
  const available = (Object.keys(images) as ImgKey[]).filter((k) => images[k]?.light || images[k]?.dark)
    .sort((a, b) => (a === own ? -1 : b === own ? 1 : 0) || ALL_KEYS.indexOf(a) - ALL_KEYS.indexOf(b));
  const current = use === "custom" ? own : use;
  const tile = (selected: boolean) => `flex w-20 flex-col items-center gap-1 rounded-xl border p-1.5 text-center text-[10px] font-semibold leading-tight transition ${selected ? "border-doshi-600 bg-doshi-50 ring-2 ring-doshi-300 text-doshi-800" : "border-gray-200 text-gray-600 hover:border-doshi-300"}`;
  const thumb = "flex h-12 w-full items-center justify-center overflow-hidden rounded-lg bg-[repeating-conic-gradient(#f3f0f9_0_25%,#fff_0_50%)] bg-[length:12px_12px]";
  return (
    <div className="flex flex-wrap gap-2">
      {available.map((k) => {
        const src = images[k]!.light ?? images[k]!.dark!;
        return (
          <button key={k} type="button" onClick={() => onPick(k)} className={tile(current === k)} title={imageLabel(k)}>
            <span className={thumb}><img src={src} alt="" className="h-full w-full object-contain" /></span>
            <span className="line-clamp-2">{k === own ? "Imagen de aquí" : imageLabel(k)}</span>
          </button>
        );
      })}
      {!available.includes(own) && (
        <button type="button" onClick={onUpload} className={tile(false) + " border-dashed"}>
          <span className={thumb + " text-xl text-doshi-600"}>＋</span>
          <span>Subir imagen para aquí</span>
        </button>
      )}
      <button type="button" onClick={() => onPick("default")} className={tile(current === "default")}>
        <span className={thumb}><DoshiMark className="h-10 w-10" /></span><span>Mascota Doshi</span>
      </button>
      {allowNone && (
        <button type="button" onClick={() => onPick("none")} className={tile(current === "none")}>
          <span className={thumb + " text-lg text-gray-400"}>⦸</span><span>No mostrar</span>
        </button>
      )}
    </div>
  );
}
