"use client";
import { useEffect, useRef, useState } from "react";
import { ImageEditor, autoSquare } from "./image-editor";

export type GalleryItem = { key: string; kind: "existing" | "new" | "legacy"; id?: string; src: string; blob?: Blob; gif?: boolean };
export const MAX_PHOTOS = 8;
/** Los GIF se suben tal cual (para no perder la animación); Vercel acepta máximo ~4.5 MB por envío */
export const MAX_GIF = 8 * 1024 * 1024;

/** Administra las fotos del producto: subir varias, ordenar (la primera es la portada), editar/recortar y quitar */
export function GalleryManager({ items, setItems }: { items: GalleryItem[]; setItems: (f: (prev: GalleryItem[]) => GalleryItem[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const dragFrom = useRef<number | null>(null);

  // Libera las URLs temporales al salir
  useEffect(() => () => items.forEach((i) => i.kind === "new" && URL.revokeObjectURL(i.src)), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function addFiles(list: FileList | null) {
    if (!list?.length) return;
    setMsg(null);
    const room = MAX_PHOTOS - items.length;
    const files = Array.from(list).filter((f) => f.type.startsWith("image/")).slice(0, Math.max(0, room));
    if (list.length > room) setMsg(`Máximo ${MAX_PHOTOS} fotos: se agregaron ${files.length}.`);
    setBusy(true);
    const added: GalleryItem[] = [];
    for (const f of files) {
      if (f.type === "image/gif") {
        if (f.size > MAX_GIF) { setMsg(`“${f.name}” pesa ${(f.size / 1048576).toFixed(1)} MB. Los GIF pueden pesar máximo 8 MB: redúcelo (por ejemplo en ezgif.com › Optimize) y súbelo de nuevo.`); continue; }
        added.push({ key: crypto.randomUUID(), kind: "new", src: URL.createObjectURL(f), blob: f, gif: true });
        continue;
      }
      const raw = URL.createObjectURL(f);
      try {
        // Se centra automáticamente en un cuadrado de 1200×1200 (más liviano y sin deformar)
        const blob = await autoSquare(raw);
        added.push({ key: crypto.randomUUID(), kind: "new", src: URL.createObjectURL(blob), blob });
      } catch { setMsg(`No se pudo leer “${f.name}”.`); }
      finally { URL.revokeObjectURL(raw); }
    }
    setItems((prev) => [...prev, ...added]);
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  const move = (from: number, to: number) => setItems((prev) => {
    if (to < 0 || to >= prev.length || from === to) return prev;
    const next = [...prev]; const [it] = next.splice(from, 1); next.splice(to, 0, it); return next;
  });
  const remove = (key: string) => setItems((prev) => prev.filter((i) => i.key !== key));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {items.map((it, i) => (
          <div key={it.key} draggable
            onDragStart={() => (dragFrom.current = i)} onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (dragFrom.current != null) move(dragFrom.current, i); dragFrom.current = null; }}
            className={`group relative aspect-square overflow-hidden rounded-xl border-2 bg-white ${i === 0 ? "border-doshi-600" : "border-doshi-100"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.src} alt={`Foto ${i + 1}`} className={`h-full w-full ${it.gif ? "object-contain" : "object-cover"}`} />
            {it.gif && <span className="absolute right-1 top-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-black text-white">GIF</span>}
            {i === 0 && <span className="absolute left-1 top-1 rounded-md bg-doshi-600 px-1.5 py-0.5 text-[10px] font-black text-white">PORTADA</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/55 p-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
              <button type="button" title="Mover a la izquierda" disabled={i === 0} onClick={() => move(i, i - 1)} className="rounded px-1.5 text-sm text-white disabled:opacity-30">◀</button>
              <button type="button" title={it.gif ? "Los GIF no se editan aquí (perderían la animación)" : "Editar / recortar"} disabled={it.gif} onClick={() => setEditing(it)} className="rounded px-1.5 text-sm text-white disabled:opacity-30">✎</button>
              <button type="button" title="Quitar" onClick={() => remove(it.key)} className="rounded px-1.5 text-sm text-white">✕</button>
              <button type="button" title="Mover a la derecha" disabled={i === items.length - 1} onClick={() => move(i, i + 1)} className="rounded px-1.5 text-sm text-white disabled:opacity-30">▶</button>
            </div>
          </div>
        ))}
        {items.length < MAX_PHOTOS && (
          <button type="button" onClick={() => input.current?.click()} disabled={busy}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-doshi-200 text-doshi-700 hover:bg-doshi-50">
            <span className="text-2xl">{busy ? "…" : "＋"}</span><span className="text-[11px] font-bold">{busy ? "Procesando" : "Agregar fotos"}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*,.gif" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
      <p className="text-xs text-gray-500">Hasta {MAX_PHOTOS} fotos. La primera es la portada; arrástralas o usa ◀ ▶ para ordenarlas. Toca ✎ para centrar, acercar, recortar o girar. También puedes subir <b>GIF</b> animados (máx. 8 MB; se muestran completos, sin recortar). Las fotos pueden pesar lo que sea: se reducen solas.</p>
      {msg && <p className="text-xs font-semibold text-amber-700">{msg}</p>}

      {editing && (
        <ImageEditor src={editing.src} onClose={() => setEditing(null)}
          onSave={(blob) => {
            const src = URL.createObjectURL(blob);
            // Una foto editada se guarda como foto nueva en el mismo lugar
            setItems((prev) => prev.map((p) => (p.key === editing.key ? { key: p.key, kind: "new", src, blob } : p)));
            setEditing(null);
          }} />
      )}
    </div>
  );
}
