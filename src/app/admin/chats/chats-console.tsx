"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { TrashIcon } from "@/components/icons";
import { Spinner } from "@/components/forms/submit-button";
import { compressImage } from "@/lib/image-compress";
import { fileToField } from "@/lib/upload-client";
import { ZoomImg } from "@/components/image-lightbox";

type Row = {
  id: string; name: string; email: string | null; userId: string | null; status: "bot" | "waiting" | "active" | "closed";
  adminName: string | null; adminId: string | null; lastMessageAt: string; last: string | null; unread: number;
};
type Msg = { id: string; role: "user" | "bot" | "admin" | "system"; content: string; authorName: string | null; createdAt: string };
type Detail = { conversation: Row & { createdAt: string }; orders: { id: string; reference: string; status: string; total: string }[] };

const BADGE: Record<Row["status"], string> = {
  waiting: "bg-amber-100 text-amber-800",
  active: "bg-emerald-100 text-emerald-800",
  closed: "bg-gray-200 text-gray-700",
  bot: "bg-doshi-100 text-doshi-800",
};
const LABEL: Record<Row["status"], string> = { waiting: "Esperando", active: "En atención", closed: "Cerrado", bot: "Solo bot" };
const time = (d: string) => new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", day: "numeric", month: "short", timeZone: "America/Bogota" }).format(new Date(d));
const clean = (s: string) => s.replace(/\s*\[ASESOR\]\s*/g, " ").replace(/\[\[pdf:([^|\]]+)\|[^\]]+\]\]/g, "📄 $1 (PDF)").replace(/\*\*/g, "").trim();

function beep() {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = 0.08;
    o.start(); o.stop(ctx.currentTime + 0.18);
  } catch { /* sin audio */ }
}

export function ChatsConsole({ initialId }: { initialId: string | null }) {
  const [filter, setFilter] = useState<"abiertos" | "todos">("abiertos");
  const [rows, setRows] = useState<Row[]>([]);
  const [botUnread, setBotUnread] = useState(0);
  const [me, setMe] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(initialId);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const waitingRef = useRef<number | null>(null);

  const loadList = useCallback(async () => {
    const res = await fetch(`/api/admin/chats?filtro=${filter}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setRows(data.chats);
    setBotUnread(data.botUnread ?? 0);
    setMe(data.me);
    setLoaded(true);
    if (waitingRef.current !== null && data.waiting > waitingRef.current) beep(); // aviso sonoro cuando llega un cliente nuevo
    waitingRef.current = data.waiting;
  }, [filter]);

  useEffect(() => {
    loadList().catch(() => {});
    const t = setInterval(() => loadList().catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [loadList]);

  const lastAt = msgs.length ? msgs[msgs.length - 1].createdAt : null;

  const loadChat = useCallback(async (id: string, after: string | null) => {
    const res = await fetch(`/api/admin/chats/${id}${after ? `?after=${encodeURIComponent(after)}` : ""}`, { cache: "no-store" });
    if (!res.ok) { if (res.status === 404) { setSel(null); setDetail(null); } return; }
    const data = await res.json();
    if (!after) {
      setDetail({ conversation: data.conversation, orders: data.orders }); setMsgs(data.messages);
      // Visto: se quita el número del menú, del ícono de la app y la notificación del celular de este chat
      window.dispatchEvent(new Event("doshi:chats-seen"));
      navigator.serviceWorker?.getRegistration?.().then((r) => r?.getNotifications({ tag: `chat-${id}` }))
        .then((ns) => ns?.forEach((n) => n.close())).catch(() => {});
    }
    else {
      setDetail((d) => (d ? { ...d, conversation: data.conversation } : d));
      setMsgs((prev) => { const seen = new Set(prev.map((m) => m.id)); return [...prev, ...data.messages.filter((m: Msg) => !seen.has(m.id))]; });
    }
  }, []);

  useEffect(() => {
    setMsgs([]); setDetail(null);
    if (sel) loadChat(sel, null).then(() => loadList()).catch(() => {});
    else loadList().catch(() => {}); // al volver a la lista, los números ya actualizados
  }, [sel, loadChat]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!sel) return;
    const t = setInterval(() => loadChat(sel, lastAt).catch(() => {}), 3000);
    return () => clearInterval(t);
  }, [sel, lastAt, loadChat]);

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [msgs.length]);

  // Celular: la conversación abierta ocupa toda la pantalla (también con el teclado abierto)
  // y la página de fondo no se mueve al tocar fuera o dentro del chat.
  const [vp, setVp] = useState<{ h: number; top: number } | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    if (!sel || mq.matches) { setVp(null); return; }
    const vv = window.visualViewport;
    const update = () => setVp(vv ? { h: vv.height, top: vv.offsetTop } : { h: window.innerHeight, top: 0 });
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    const html = document.documentElement, body = document.body;
    const prev = [html.style.overflow, body.style.overflow, body.style.overscrollBehavior];
    html.style.overflow = "hidden"; body.style.overflow = "hidden"; body.style.overscrollBehavior = "none";
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      [html.style.overflow, body.style.overflow, body.style.overscrollBehavior] = prev;
    };
  }, [sel]);

  // Confirmación de borrado (ventanita propia en vez del aviso del navegador)
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => { setConfirmDel(false); }, [sel]);
  useEffect(() => {
    if (!confirmDel) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setConfirmDel(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [confirmDel]);

  /** El asesor envía una foto al cliente (se reduce en el navegador; el texto escrito va como pie de foto) */
  const photoRef = useRef<HTMLInputElement>(null);
  async function sendPhoto(file: File) {
    if (!sel) return;
    setSending(true);
    try {
      const fd = new FormData();
      fd.append("file", await fileToField(await compressImage(file, { maxSide: 1600, quality: 0.82 })));
      if (text.trim()) fd.append("caption", text.trim());
      const res = await fetch(`/api/admin/chats/${sel}/photo`, { method: "POST", body: fd });
      if (!res.ok) { alert((await res.json().catch(() => ({}))).error ?? "No se pudo enviar la foto"); return; }
      setText("");
      await loadChat(sel, lastAt);
      loadList().catch(() => {});
    } finally { setSending(false); }
  }

  /** Elimina un mensaje de la conversación (también desaparece del chat del cliente) */
  async function deleteMessage(id: string) {
    if (!sel || !confirm("¿Eliminar este mensaje? También se borra del chat del cliente.")) return;
    const res = await fetch(`/api/admin/chats/${sel}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "deleteMessage", messageId: id }) });
    if (!res.ok) { alert((await res.json().catch(() => ({}))).error ?? "No se pudo eliminar"); return; }
    setMsgs((prev) => prev.filter((m) => m.id !== id));
  }

  /** Foto pegada (Ctrl+V) o arrastrada al campo de texto */
  function imageFrom(list: DataTransferItemList | FileList | null | undefined): File | null {
    if (!list) return null;
    for (const it of Array.from(list as ArrayLike<DataTransferItem | File>)) {
      const f = it instanceof File ? it : it.kind === "file" ? it.getAsFile() : null;
      if (f && f.type.startsWith("image/")) return f;
    }
    return null;
  }
  const [dragging, setDragging] = useState(false);
  // Foto pegada, arrastrada o elegida: se muestra para confirmar antes de enviarla
  const [pending, setPending] = useState<{ file: File; url: string } | null>(null);
  const pick = (f: File) => { setPending((old) => { if (old) URL.revokeObjectURL(old.url); return { file: f, url: URL.createObjectURL(f) }; }); };
  const cancelPending = () => setPending((old) => { if (old) URL.revokeObjectURL(old.url); return null; });
  useEffect(() => { setPending((old) => { if (old) URL.revokeObjectURL(old.url); return null; }); }, [sel]); // al cambiar de chat se descarta

  async function act(action: "reply" | "take" | "close" | "delete", message?: string) {
    if (!sel) return;
    setSending(true);
    try {
      const res = await fetch(`/api/admin/chats/${sel}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, message }) });
      if (!res.ok) { alert((await res.json().catch(() => ({}))).error ?? "No se pudo completar"); return; }
      if (action === "delete") { setConfirmDel(false); setSel(null); setDetail(null); setMsgs([]); }
      else await loadChat(sel, lastAt);
      if (action === "reply") setText("");
      loadList().catch(() => {});
    } finally { setSending(false); }
  }

  const c = detail?.conversation;
  const open = c && (c.status === "waiting" || c.status === "active");
  const mine = c?.status === "active" && c.adminId === me;

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      {/* Lista de conversaciones */}
      <aside className={`card overflow-hidden p-0 ${sel ? "hidden lg:block" : ""}`}>
        <div className="flex gap-1 border-b p-2">
          {(["abiertos", "todos"] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)}
              className={`inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-bold ${filter === f ? "bg-doshi-600 text-white" : "text-gray-600 hover:bg-gray-100"}`}>
              {f === "abiertos" ? "Por atender" : "Últimos 30 días"}
              {f === "todos" && botUnread > 0 && <span title="Chats con la IA con mensajes nuevos" className="ml-1.5 inline-grid h-5 min-w-5 place-items-center rounded-full bg-pink-500 px-1 align-middle text-[11px] font-black text-white">{botUnread}</span>}
            </button>
          ))}
        </div>
        <ul className="max-h-[70vh] divide-y overflow-y-auto">
          {loaded && rows.length === 0 && (
            <li className="p-6 text-center text-sm text-gray-500">{filter === "abiertos" ? "No hay clientes esperando un asesor 🎉" : "Sin conversaciones recientes."}</li>
          )}
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => setSel(r.id)} className={`block w-full px-3 py-3 text-left hover:bg-doshi-50 ${sel === r.id ? "bg-doshi-50" : ""}`}>
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-bold text-gray-900">{r.name}</span>
                  {r.unread > 0 && r.id !== sel && (r.status === "waiting" || r.status === "active"
                    ? <span title={`${r.unread} mensaje${r.unread === 1 ? "" : "s"} nuevo${r.unread === 1 ? "" : "s"}`} className="rounded-full bg-pink-500 px-2 text-xs font-black text-white">{r.unread}</span>
                    : <span title={`El cliente envió ${r.unread} mensaje${r.unread === 1 ? "" : "s"} (lo atiende la IA)`} className="rounded-full bg-doshi-500 px-2 text-xs font-black text-white">{r.unread}</span>)}
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${BADGE[r.status]}`}>{LABEL[r.status]}</span>
                </div>
                <p className="mt-0.5 truncate text-xs text-gray-500">{r.last ? clean(r.last) : "—"}</p>
                <p className="text-[11px] text-gray-400">{time(r.lastMessageAt)}{r.adminName && r.status === "active" ? ` · ${r.adminName}` : ""}</p>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Conversación */}
      <section
        style={vp ? { height: vp.h, top: vp.top } : undefined}
        className={`card flex flex-col overflow-hidden p-0 ${sel ? "fixed inset-x-0 top-0 z-[70] h-[100dvh] rounded-none border-0 lg:static lg:z-auto lg:h-[75vh] lg:min-h-[480px] lg:rounded-2xl lg:border" : "hidden h-[75vh] min-h-[480px] lg:flex"}`}>
        {!c ? (
          <div className="grid flex-1 place-items-center p-6 text-center text-sm text-gray-500">{sel ? "Cargando…" : "Elige una conversación de la lista."}</div>
        ) : (
          <>
            <header className="flex flex-wrap items-center gap-2 border-b px-4 py-3 pt-[max(.75rem,env(safe-area-inset-top))]">
              <button type="button" onClick={() => setSel(null)} className="rounded-lg px-2 py-1 text-lg lg:hidden" aria-label="Volver">←</button>
              <div className="min-w-0 flex-1">
                <p className="truncate font-black text-gray-900">{c.name} <span className={`ml-1 rounded-full px-2 py-0.5 align-middle text-[11px] font-bold ${BADGE[c.status]}`}>{LABEL[c.status]}</span></p>
                <p className="truncate text-xs text-gray-500">{c.email ?? "Visitante sin cuenta"}{c.adminName && c.status === "active" ? ` · Atiende: ${c.adminName}` : ""}</p>
              </div>
              {c.status === "waiting" && <button type="button" disabled={sending} onClick={() => act("take")} className="btn-primary px-3 py-1.5 text-sm">Atender</button>}
              {c.status === "active" && !mine && <button type="button" disabled={sending} onClick={() => act("take")} className="btn-secondary px-3 py-1.5 text-sm">Tomar el chat</button>}
              {open && <button type="button" disabled={sending} onClick={() => act("close")} className="btn-secondary px-3 py-1.5 text-sm">Cerrar chat</button>}
              <div className="relative">
                <button type="button" disabled={sending} onClick={() => setConfirmDel((v) => !v)} aria-expanded={confirmDel} aria-haspopup="dialog"
                  title="Eliminar conversación"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-bold transition ${confirmDel ? "border-red-600 bg-red-600 text-white" : "border-red-200 bg-white text-red-600 hover:border-red-300 hover:bg-red-50 dark:border-red-900/60 dark:bg-transparent dark:text-red-400 dark:hover:bg-red-950/40"}`}>
                  <TrashIcon className="h-4 w-4" /><span className="hidden sm:inline">Eliminar</span>
                </button>
                {confirmDel && (
                  <div role="dialog" aria-label="Confirmar eliminación"
                    className="absolute right-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-red-100 bg-white p-4 text-left shadow-xl dark:border-red-900/50 dark:bg-[#18122a]">
                    <div className="flex gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-red-50 text-red-600"><TrashIcon className="h-5 w-5" /></span>
                      <div>
                        <p className="font-black text-gray-900 dark:text-gray-100">¿Eliminar esta conversación?</p>
                        <p className="mt-1 text-xs text-gray-500">Se borrarán todos los mensajes con {c.name}. Esto no se puede deshacer.</p>
                      </div>
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                      <button type="button" onClick={() => setConfirmDel(false)} className="btn-secondary px-3 py-1.5 text-sm">Cancelar</button>
                      <button type="button" disabled={sending} onClick={() => act("delete")} className="btn-danger px-3 py-1.5 text-sm">{sending ? <><Spinner />Eliminando…</> : "Sí, eliminar"}</button>
                    </div>
                  </div>
                )}
              </div>
            </header>

            {detail.orders.length > 0 && (
              <div className="flex shrink-0 gap-1.5 overflow-x-auto whitespace-nowrap border-b bg-gray-50 px-4 py-2 text-xs lg:flex-wrap lg:whitespace-normal">
                <span className="shrink-0 font-bold text-gray-500">Pedidos:</span>
                {detail.orders.map((o) => (
                  <Link key={o.id} href={`/admin/pedidos/${o.id}`} target="_blank" className="shrink-0 rounded-full border bg-white px-2 py-0.5 font-semibold text-doshi-700 hover:bg-doshi-50">{o.reference} · {o.status} · {o.total}</Link>
                ))}
              </div>
            )}

            <div ref={list} className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-gray-50/60 px-4 py-4 text-sm">
              {msgs.map((m) => {
                if (m.role === "system") return <p key={m.id} className="mx-auto max-w-[90%] text-center text-xs text-gray-500">— {m.content} · {time(m.createdAt)} —</p>;
                const del = <button type="button" onClick={() => deleteMessage(m.id)} title="Eliminar mensaje" aria-label="Eliminar mensaje"
                  className="self-center rounded-full p-1.5 text-gray-400 opacity-60 transition hover:bg-red-50 hover:text-red-600 hover:opacity-100 group-hover:opacity-100"><TrashIcon className="h-4 w-4" /></button>;
                const right = m.role === "admin";
                return (
                  <div key={m.id} className={`group flex items-start gap-1 ${right ? "justify-end" : "justify-start"}`}>
                    {right && del}
                    <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${right ? "rounded-br-sm bg-emerald-600 text-white" : m.role === "bot" ? "rounded-bl-sm border border-doshi-100 bg-doshi-50 text-gray-700" : "rounded-bl-sm border bg-white text-gray-900"}`}>
                      <p className={`text-[11px] font-bold ${right ? "text-emerald-100" : "text-gray-400"}`}>{m.role === "bot" ? "🤖 Bot" : m.role === "admin" ? `${m.authorName ?? "Asesor"}` : c.name} · {time(m.createdAt)}</p>
                      <p className="whitespace-pre-wrap leading-relaxed">{(m.role === "bot" ? clean(m.content) : m.content).replace(/\[\[proof:[\w-]+\|(img|pdf)\]\]/g, "").replace(/\[\[photo:[\w-]+\]\]/g, "").trim()}</p>
                      {[...m.content.matchAll(/\[\[photo:([\w-]{1,64})\]\]/g)].map((p) => <AdminPhoto key={p[1]} id={p[1]} />)}
                      {[...m.content.matchAll(/\[\[proof:([\w-]{1,64})\|(img|pdf)\]\]/g)].map((p) => (
                        p[2] === "pdf"
                          ? <a key={p[1]} href={`/api/payment-proofs/${p[1]}`} target="_blank" rel="noopener" className="mt-1 block font-bold underline">📄 Ver comprobante (PDF)</a>
                          : <ZoomImg key={p[1]} src={`/api/payment-proofs/${p[1]}`} alt="Comprobante" className="max-h-56 rounded-lg border object-contain" />
                      ))}
                    </div>
                    {!right && del}
                  </div>
                );
              })}
            </div>

            <div className="flex shrink-0 gap-2 overflow-x-auto border-t bg-gray-50 px-3 py-2">
              <button type="button" disabled={sending} className="shrink-0 rounded-full border border-doshi-200 bg-white px-3 py-1 text-xs font-bold text-doshi-700 hover:bg-doshi-50"
                onClick={() => setText(`¡Hola ${c.name.split(" ")[0]}! 💜 ¿Ya te llegó tu pedido? Nos encantaría ver cómo quedó: si quieres, envíanos una foto con el botón 📎 → "Enviar una foto" y, si nos autorizas, la compartimos en nuestras redes. ¡Gracias!`)}>📷 Pedir foto del pedido</button>
            </div>
            <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pick(f); }} />
            {pending && (
              <div className="flex items-center gap-3 border-t bg-emerald-50/60 px-3 py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pending.url} alt="Foto a enviar" className="h-16 w-16 shrink-0 rounded-lg border object-cover" />
                <p className="min-w-0 flex-1 text-xs text-gray-600">¿Enviar esta foto al cliente?{text.trim() ? " Lo que escribiste irá como pie de foto." : ""}</p>
                <button type="button" onClick={cancelPending} disabled={sending} className="btn-secondary px-3 py-1.5 text-xs">Cancelar</button>
                <button type="button" disabled={sending} onClick={async () => { const f = pending.file; await sendPhoto(f); cancelPending(); }} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50">{sending ? "Enviando…" : "📷 Enviar foto"}</button>
              </div>
            )}
            <form className="flex items-end gap-2 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]" onSubmit={(e) => { e.preventDefault(); if (text.trim()) act("reply", text.trim()); }}>
              <button type="button" disabled={sending} onClick={() => photoRef.current?.click()} title="Enviar una foto al cliente (lo que escribas va como pie de foto)" aria-label="Enviar foto"
                className="grid h-[52px] w-11 shrink-0 place-items-center rounded-xl border border-gray-300 text-xl hover:bg-gray-50 disabled:opacity-50">📷</button>
              <textarea
                onPaste={(e) => { const f = imageFrom(e.clipboardData?.items); if (f) { e.preventDefault(); pick(f); } }}
                onDragOver={(e) => { if (Array.from(e.dataTransfer.items).some((i) => i.kind === "file")) { e.preventDefault(); setDragging(true); } }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { setDragging(false); const f = imageFrom(e.dataTransfer.files); if (f) { e.preventDefault(); pick(f); } }}
                rows={2}
                value={text}
                maxLength={2000}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (text.trim()) act("reply", text.trim()); } }}
                placeholder={open ? "Escribe tu respuesta… (Enter para enviar · pega una imagen con Ctrl+V)" : "El chat está cerrado. Si escribes, se vuelve a abrir con el cliente."}
                className={`min-h-[52px] flex-1 resize-none rounded-xl border px-3 ${dragging ? "border-emerald-500 bg-emerald-50" : "border-gray-300"} py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200`}
              />
              <button type="submit" disabled={sending || !text.trim()} className="h-[52px] rounded-xl bg-emerald-600 px-4 font-bold text-white hover:bg-emerald-700 disabled:opacity-50">Enviar</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

/** Foto que envió el cliente: se ve en grande y se puede descargar para publicarla. Se borra a los 5 días. */
function AdminPhoto({ id }: { id: string }) {
  const [gone, setGone] = useState(false);
  const src = `/api/chat/photos/${id}`;
  if (gone) return <p className="mt-1 text-xs italic opacity-80">🕓 Foto borrada (se guardan 5 días)</p>;
  return (
    <div className="mt-1">
      <ZoomImg src={src} alt="Foto del cliente" download={`${src}?descargar=1`} onError={() => setGone(true)} onLoad={(e) => { const box = (e.currentTarget as HTMLElement).closest(".overflow-y-auto"); if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 400) box.scrollTo({ top: box.scrollHeight }); }} className="max-h-64 rounded-lg border object-contain" />
      <a href={`${src}?descargar=1`} className="mt-1 inline-block text-xs font-bold underline">⬇️ Descargar foto</a>
    </div>
  );
}
