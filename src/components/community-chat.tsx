"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type M = { id: string; author: string; member: boolean; content: string; createdAt: string; mine: boolean };
const hour = (iso: string) => new Date(iso).toLocaleString("es-CO", { weekday: "short", hour: "numeric", minute: "2-digit" });

/** Chat general de la comunidad: solo texto, se actualiza solo y se borra cada lunes. `admin` muestra botones para moderar. */
/** `panel`: ventana flotante igual a la del chat con asesor (pantalla completa en celular). */
export function CommunityChat({ admin = false, panel = false, onClose }: { admin?: boolean; panel?: boolean; onClose?: () => void }) {
  const fullscreen = panel;
  const [msgs, setMsgs] = useState<M[]>([]);
  const [me, setMe] = useState<{ name: string; member: boolean } | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const last = msgs.length ? msgs[msgs.length - 1].createdAt : null;

  // Pantalla completa (como el chat con asesor): ocupa el área visible, también con el teclado abierto, y la página no se mueve
  const [vp, setVp] = useState<{ h: number; top: number } | null>(null);
  useEffect(() => {
    if (!fullscreen || window.matchMedia("(min-width: 640px)").matches) { setVp(null); return; } // en computador es una ventana flotante
    const vv = window.visualViewport;
    const update = () => setVp(vv ? { h: vv.height, top: vv.offsetTop } : { h: window.innerHeight, top: 0 });
    update();
    vv?.addEventListener("resize", update); vv?.addEventListener("scroll", update); window.addEventListener("resize", update);
    const html = document.documentElement, body = document.body;
    const prev = [html.style.overflow, body.style.overflow, body.style.overscrollBehavior];
    html.style.overflow = "hidden"; body.style.overflow = "hidden"; body.style.overscrollBehavior = "none";
    return () => {
      vv?.removeEventListener("resize", update); vv?.removeEventListener("scroll", update); window.removeEventListener("resize", update);
      [html.style.overflow, body.style.overflow, body.style.overscrollBehavior] = prev;
    };
  }, [fullscreen]);

  const load = useCallback(async (after: string | null) => {
    const res = await fetch(`/api/comunidad${after ? `?after=${encodeURIComponent(after)}` : ""}`, { cache: "no-store" });
    if (!res.ok) return;
    const d = await res.json();
    setMe({ name: d.me, member: d.member });
    setMsgs((prev) => {
      const base = after ? prev : [];
      const seen = new Set(base.map((m) => m.id));
      let out = [...base, ...(d.messages as M[]).filter((m) => !seen.has(m.id))];
      if (Array.isArray(d.ids)) { const keep = new Set<string>(d.ids); out = out.filter((m) => keep.has(m.id)); } // borrados por moderación o el lunes
      return out;
    });
  }, []);

  useEffect(() => { load(null).catch(() => {}); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") load(last).catch(() => {}); }, 4000);
    return () => clearInterval(t);
  }, [last, load]);
  useEffect(() => {
    const el = list.current; if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 200 || msgs.length < 3) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs.length]);

  async function send() {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/comunidad", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: t }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "No se pudo enviar");
      setText("");
      setMsgs((prev) => (prev.some((m) => m.id === d.message.id) ? prev : [...prev, d.message]));
      setTimeout(() => list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }), 50);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function moderate(id: string, action: "delete" | "ban") {
    if (!confirm(action === "ban" ? "¿Bloquear a esta persona 7 días y borrar todos sus mensajes?" : "¿Eliminar este mensaje?")) return;
    const res = await fetch("/api/admin/comunidad", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id }) });
    if (!res.ok) { alert((await res.json().catch(() => ({}))).error ?? "No se pudo"); return; }
    load(null).catch(() => {});
  }

  const shell = fullscreen
    ? "fixed inset-x-0 top-0 z-[60] flex h-[100dvh] flex-col overflow-hidden bg-white dark:bg-[#140e22] sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[calc(100vh-3rem)] sm:w-[390px] sm:rounded-2xl sm:border sm:border-doshi-100 sm:shadow-2xl"
    : "card flex h-[70vh] min-h-[420px] flex-col overflow-hidden p-0";
  return (
    <>
    <div role={fullscreen ? "dialog" : undefined} aria-label={fullscreen ? "Chat de los doshis" : undefined} className={shell} style={fullscreen && vp ? { height: vp.h, top: vp.top, bottom: "auto" } : undefined}>
      {fullscreen && (
        <header className="flex shrink-0 items-center gap-3 bg-gradient-to-r from-doshi-700 to-doshi-500 px-3 pb-3 pt-[max(.75rem,env(safe-area-inset-top))] text-white">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-xl">🐾</span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-black leading-tight">Chat de los doshis</p>
            <p className="truncate text-xs text-white/80">Comunidad · solo texto · se borra cada lunes</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar el chat de los doshis" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-2xl hover:bg-white/15">✕</button>
        </header>
      )}
      <div ref={list} className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-doshi-50/40 px-4 py-4 text-sm">
        {msgs.length === 0 && <p className="py-10 text-center text-gray-500">Aún no hay mensajes esta semana. ¡Saluda a la comunidad! 🐾</p>}
        {msgs.map((m) => (
          <div key={m.id} className={`group flex items-start gap-1 ${m.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${m.mine ? "rounded-br-sm bg-doshi-600 text-white" : "rounded-bl-sm border border-doshi-100 bg-white text-gray-900"}`}>
              <p className={`text-[11px] font-bold ${m.mine ? "text-doshi-100" : m.member ? "text-doshi-700" : "text-gray-500"}`}>{m.author}{m.member && !m.mine ? " ✓" : ""} · {hour(m.createdAt)}</p>
              <p className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</p>
            </div>
            {admin && (
              <div className="flex flex-col gap-1 self-center opacity-60 group-hover:opacity-100">
                <button type="button" onClick={() => moderate(m.id, "delete")} className="rounded-full px-1.5 text-xs text-red-600 hover:bg-red-50" title="Eliminar mensaje">🗑</button>
                <button type="button" onClick={() => moderate(m.id, "ban")} className="rounded-full px-1.5 text-xs text-red-600 hover:bg-red-50" title="Bloquear 7 días">⛔</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {error && <p className="px-4 pt-2 text-center text-xs font-semibold text-red-600">{error}</p>}
      <form className="flex shrink-0 items-end gap-2 border-t border-doshi-100 p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea rows={1} value={text} maxLength={300} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          onPaste={(e) => { if (Array.from(e.clipboardData.items).some((i) => i.kind === "file")) e.preventDefault(); }}
          onDrop={(e) => e.preventDefault()}
          placeholder={me ? `Escribe como ${me.name}…` : "Escribe un mensaje…"}
          className="max-h-28 min-h-[44px] min-w-0 flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2.5 text-base focus:border-doshi-500 focus:outline-none focus:ring-2 focus:ring-doshi-200 sm:text-sm" />
        <button type="submit" disabled={busy || !text.trim()} className="btn-primary h-[44px] shrink-0 px-4 disabled:opacity-50" aria-label="Enviar">➤</button>
      </form>
      <p className="shrink-0 px-3 pb-[max(.5rem,env(safe-area-inset-bottom))] text-[11px] text-gray-400">
        {me && !me.member ? <>Escribes como <b>{me.name}</b>. <a href="/login?next=/comunidad" className="font-bold text-doshi-700 underline">Inicia sesión</a> para salir con tu nombre. </> : null}
        Solo texto · el chat se borra cada lunes · sé amable 💜 · no compartas datos personales
      </p>
    </div>
    </>
  );
}
