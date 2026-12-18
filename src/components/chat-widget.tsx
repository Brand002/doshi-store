"use client";
import { safeInternalPath } from "@/lib/safe-path";
import { ZoomImg } from "./image-lightbox";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChatMark } from "@/components/logo";
import { useBrand } from "@/components/brand-context";
import { fileToField } from "@/lib/upload-client";
import { compressImage } from "@/lib/image-compress";

type Role = "user" | "bot" | "admin" | "system";
type Msg = { id: string; role: Role; content: string; authorName: string | null; createdAt: string };
type Status = "bot" | "waiting" | "active" | "closed";
type Conv = { id: string; token: string };

const KEY = "doshi_chat_conv";
const GREETING: Msg = { id: "greeting", role: "bot", authorName: null, createdAt: "", content: "¡Hola! Soy **Doshi** 🐾, el asistente de la tienda. Te ayudo con productos, precios, envíos, pagos y el estado de tus pedidos. Si lo prefieres, te conecto con un asesor. ¿Qué necesitas?" };
const SUGGESTIONS = ["¿Qué me recomiendas para regalar?", "¿Dónde está mi pedido?", "¿Cuánto cuesta el envío?", "¿Cómo puedo pagar?"];
const HANDOFF_TAG = /\s*\[ASESOR\]\s*/g;
/** Enlaces externos que el bot puede mostrar (solo estos; el resto queda como texto) */
const EXTERNAL_OK = /^(?:https?:\/\/)?(?:www\.)?pookyboo\.carrd\.co\/?$/i;
const EXTERNAL_URL = "https://pookyboo.carrd.co/";

/** Enlace externo permitido: se abre en una ventana/pestaña aparte y la tienda queda abierta */
function ExtLink({ children }: { children: React.ReactNode }) {
  return (
    <a href={EXTERNAL_URL} target="_blank" rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="font-bold text-doshi-700 underline underline-offset-2">{children} ↗</a>
  );
}

/** Convierte **negrita** y [texto](/ruta) en elementos seguros (solo enlaces internos de la tienda). */
function inline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|((?:https?:\/\/)?(?:www\.)?pookyboo\.carrd\.co\/?)/gi;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) { const k = `${keyBase}-${i++}`; out.push(<b key={k}>{inline(m[1], k)}</b>); }
    else if (m[4]) out.push(<ExtLink key={`${keyBase}-${i++}`}>{m[4]}</ExtLink>); // dirección escrita sin formato
    else if (safeInternalPath(m[3], "") !== "") out.push(<Link key={`${keyBase}-${i++}`} href={m[3]} className="font-bold text-doshi-700 underline underline-offset-2">{m[2]}</Link>);
    else if (EXTERNAL_OK.test(m[3])) out.push(<ExtLink key={`${keyBase}-${i++}`}>{m[2]}</ExtLink>);
    else out.push(m[2]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const PROOF_TAG = /\[\[proof:([\w-]{1,64})\|(img|pdf)\]\]/;

/** Comprobante de pago que el cliente envió por el chat (miniatura o PDF). */
function ProofThumb({ id, kind }: { id: string; kind: string }) {
  const href = `/api/payment-proofs/${id}`;
  return kind === "pdf"
    ? <a href={href} target="_blank" rel="noopener" className="mt-1 inline-flex items-center gap-2 rounded-lg bg-white/20 px-3 py-2 font-bold underline">📄 Ver PDF</a>
    : <ZoomImg src={href} alt="Comprobante" className="max-h-48 rounded-lg border border-white/30 object-contain" />;
}

const PHOTO_TAG = /\[\[photo:([\w-]{1,64})\]\]/;

/** Foto que el cliente envió por el chat. Se borra a los 5 días: entonces se muestra un aviso. */
function PhotoThumb({ id }: { id: string }) {
  const [gone, setGone] = useState(false);
  const c = typeof window !== "undefined" ? loadConv() : null;
  const src = `/api/chat/photos/${id}${c ? `?c=${encodeURIComponent(c.id)}&t=${encodeURIComponent(c.token)}` : ""}`;
  if (gone) return <p className="mt-1 rounded-lg bg-white/20 px-2 py-1 text-xs">🕓 Foto ya no disponible (se guardan 5 días)</p>;
  return <ZoomImg src={src} alt="Foto enviada" onError={() => setGone(true)} onLoad={(e) => { const box = (e.currentTarget as HTMLElement).closest(".overflow-y-auto"); if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 400) box.scrollTo({ top: box.scrollHeight }); }} className="max-h-56 rounded-lg border border-white/30 object-contain" />;
}

function UserText({ text }: { text: string }) {
  const p = PHOTO_TAG.exec(text);
  if (p) return <><p className="whitespace-pre-wrap">{text.replace(PHOTO_TAG, "").trim()}</p><PhotoThumb id={p[1]} /></>;
  const m = PROOF_TAG.exec(text);
  if (!m) return <p className="whitespace-pre-wrap">{text}</p>;
  return <><p className="whitespace-pre-wrap">{text.replace(PROOF_TAG, "").trim()}</p><ProofThumb id={m[1]} kind={m[2]} /></>;
}

const PDF_TAG = /^\s*\[\[pdf:([^|\]]{1,80})\|(\/api\/orders\/[\w-]{1,64}\/(?:comprobante|guia))\]\]\s*$/;
const hasPdf = (m: { content: string }) => m.content.includes("[[pdf:");

/** Archivo PDF adjunto en un mensaje (ej.: comprobante de compra): ver o descargar. */
function FileCard({ title, href }: { title: string; href: string }) {
  return (
    <div className="my-1.5 flex items-center gap-3 rounded-xl border border-doshi-200 bg-doshi-50 p-2.5">
      <span className="grid h-10 w-9 shrink-0 place-items-center rounded-md bg-red-500 text-[10px] font-black text-white">PDF</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold text-gray-800">{title}</p>
        <div className="mt-0.5 flex gap-3 text-xs font-bold">
          <a href={href} target="_blank" rel="noopener" className="text-doshi-700 underline underline-offset-2">Ver</a>
          <a href={`${href}?descargar=1`} className="text-doshi-700 underline underline-offset-2">Descargar</a>
        </div>
      </div>
    </div>
  );
}

function Rich({ text }: { text: string }) {
  return (
    <>
      {text.replace(HANDOFF_TAG, " ").replace(/(\[\[pdf:[^\]]+\]\])/g, "\n$1\n").trim().split("\n").map((l, i) => {
        if (!l.trim()) return <div key={i} className="h-1.5" />;
        const pdf = PDF_TAG.exec(l);
        if (pdf) return <FileCard key={i} title={pdf[1]} href={pdf[2]} />;
        const ph = /^\s*\[\[photo:([\w-]{1,64})\]\]\s*$/.exec(l);
        if (ph) return <PhotoThumb key={i} id={ph[1]} />;
        const bullet = /^\s*[-*•]\s+/.test(l);
        const content = inline(l.replace(/^\s*[-*•]\s+/, ""), `l${i}`);
        return bullet
          ? <div key={i} className="flex gap-1.5"><span>•</span><span>{content}</span></div>
          : <Fragment key={i}><p>{content}</p></Fragment>;
      })}
    </>
  );
}

const loadConv = (): Conv | null => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); return v?.id && v?.token ? v : null; } catch { return null; }
};
const SEEN_KEY = "doshi_chat_seen";
const loadSeen = () => { try { return localStorage.getItem(SEEN_KEY) || ""; } catch { return ""; } };
const saveSeen = () => { try { localStorage.setItem(SEEN_KEY, new Date().toISOString()); } catch { /* sin almacenamiento */ } };

const saveConv = (c: Conv | null) => {
  try { if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
};

export function ChatWidget() {
  const [community, setCommunity] = useState(false);
  useEffect(() => {
    const on = (e: Event) => { const v = !!(e as CustomEvent).detail; setCommunity(v); if (v) setOpen(false); };
    window.addEventListener("doshi:community", on);
    return () => window.removeEventListener("doshi:community", on);
  }, []);
  const brandTexts = useBrand().appearance.texts;
  const [open, setOpen] = useState(false);
  const [conv, setConv] = useState<Conv | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [status, setStatus] = useState<Status>("bot");
  const [adminName, setAdminName] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [attach, setAttach] = useState(false); // menú del 📎
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null); // foto elegida, antes de enviarla
  const [publish, setPublish] = useState(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const openRef = useRef(open);
  openRef.current = open;

  const merge = useCallback((incoming: Msg[]) => {
    if (!incoming.length) return;
    setMsgs((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      if (!fresh.length) return prev;
      if (!openRef.current) {
        const seen = loadSeen();
        setUnread((u) => u + fresh.filter((m) => (m.role === "admin" || hasPdf(m)) && m.createdAt > seen).length);
      }
      return [...prev, ...fresh];
    });
  }, []);

  const lastAt = msgs.length ? msgs[msgs.length - 1].createdAt : null;

  const poll = useCallback(async (c: Conv, after: string | null) => {
    const q = new URLSearchParams({ id: c.id, token: c.token, ...(after ? { after } : {}) });
    const res = await fetch(`/api/chat?${q}`, { cache: "no-store" });
    if (res.status === 404) { saveConv(null); setConv(null); setMsgs([]); setStatus("bot"); return; }
    if (!res.ok) return;
    const data = await res.json();
    setStatus(data.status);
    setAdminName(data.adminName ?? null);
    merge(data.messages ?? []);
    // Quita los mensajes que el asesor eliminó
    if (Array.isArray(data.ids)) { const keep = new Set<string>(data.ids); setMsgs((prev) => prev.filter((m) => m.id === "greeting" || keep.has(m.id))); }
  }, [merge]);

  // Enlace del correo "te escribió un asesor" (/?chat=1): abre el chat solo
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("chat") === "1") setOpen(true);
    const o = () => setOpen(true); // botones "Hablar con un asesor" de la tienda
    window.addEventListener("doshi:open-chat", o);
    return () => window.removeEventListener("doshi:open-chat", o);
  }, []);

  // Recupera la conversación guardada en este navegador
  useEffect(() => {
    const c = loadConv();
    (async () => {
      // Si el cliente inició sesión se abre su último chat (ahí le llegan sus comprobantes de compra)
      const res = await fetch("/api/chat?mine=1", { cache: "no-store" }).catch(() => null);
      const data = res?.ok ? await res.json().catch(() => null) : null;
      if (data?.conversation) {
        const mine: Conv = data.conversation;
        setConv(mine); saveConv(mine); setStatus(data.status); setAdminName(data.adminName ?? null);
        setMsgs([]); merge(data.messages ?? []);
        return;
      }
      if (c) { setConv(c); await poll(c, null); }
    })().catch(() => {});
  }, [poll, merge]);

  // Mensajes nuevos: con asesor cada pocos segundos; con el bot también (cada 15-30 s), porque el asesor
  // puede escribirle primero al cliente (ej. desde un pedido) y el cliente debe verlo sin pedir un asesor.
  useEffect(() => {
    if (!conv) return;
    const human = status === "waiting" || status === "active";
    const tick = () => { if (document.visibilityState === "visible") poll(conv, lastAt).catch(() => {}); };
    const t = setInterval(tick, human ? (open ? 3500 : 10000) : open ? 15000 : 30000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [conv, status, open, lastAt, poll]);

  // Cliente con sesión y sin chat abierto en este navegador: si el asesor le escribe (se crea un chat nuevo), aparece solo
  useEffect(() => {
    if (conv) return;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const res = await fetch("/api/chat?mine=1", { cache: "no-store" }).catch(() => null);
      const data = res?.ok ? await res.json().catch(() => null) : null;
      if (data?.conversation) { setConv(data.conversation); saveConv(data.conversation); setStatus(data.status); setAdminName(data.adminName ?? null); merge(data.messages ?? []); }
    };
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [conv, merge]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy, open]);
  // En computador se enfoca el campo al abrir; en celular no, para que el teclado no tape el chat de entrada
  useEffect(() => {
    if (!open) return;
    setUnread(0);
    saveSeen();
    if (window.matchMedia("(min-width: 640px)").matches) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  // Celular (iPhone/Android): el chat ocupa exactamente el área visible, también cuando sale el teclado,
  // para que el campo y el botón de enviar siempre se vean. Además se bloquea el scroll de la página de fondo.
  const [vp, setVp] = useState<{ h: number; top: number } | null>(null);
  useEffect(() => {
    if (!open || window.matchMedia("(min-width: 640px)").matches) { setVp(null); return; }
    const vv = window.visualViewport;
    const update = () => setVp(vv ? { h: vv.height, top: vv.offsetTop } : { h: window.innerHeight, top: 0 });
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.body.style.overflow = prev;
    };
  }, [open]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [vp?.h]);

  async function post(payload: Record<string, unknown>) {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(conv ?? {}), ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "No pude enviar tu mensaje, intenta de nuevo.");
    if (data.id && data.token && (!conv || conv.id !== data.id)) { const c = { id: data.id, token: data.token }; setConv(c); saveConv(c); }
    if (data.status) setStatus(data.status);
    merge(data.messages ?? []);
    return data;
  }

  async function send(raw: string) {
    const content = raw.trim().slice(0, 1000);
    if (!content || busy) return;
    setText("");
    setError(null);
    setBusy(true);
    try { await post({ action: "message", message: content }); }
    catch (e) { setError((e as Error).message); setText(content); }
    finally { setBusy(false); }
  }

  /** Envía la foto o PDF del comprobante de pago del pedido pendiente. */
  async function sendProof(file: File) {
    if (busy) return;
    if (file.type === "application/pdf" && file.size > 10 * 1024 * 1024) { setError("El PDF es muy pesado (máximo 10 MB)."); return; } // las fotos se reducen solas
    setBusy(true); setError(null);
    try {
      const fd = new FormData();
      if (conv) { fd.append("id", conv.id); fd.append("token", conv.token); }
      fd.append("file", await fileToField(await compressImage(file, { maxSide: 2000, quality: 0.82 }))); // reducida y como texto (evita el 403 de Cloudflare)
      const res = await fetch("/api/chat/proof", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo enviar el comprobante.");
      if (data.id && data.token && (!conv || conv.id !== data.id)) { const c = { id: data.id, token: data.token }; setConv(c); saveConv(c); }
      merge(data.messages ?? []);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  /** Envía una foto (ej. del pedido recibido). Se reduce en el navegador para que pese poco. */
  async function sendPhoto() {
    if (busy || !photo) return;
    setBusy(true); setError(null);
    try {
      const fd = new FormData();
      if (conv) { fd.append("id", conv.id); fd.append("token", conv.token); }
      fd.append("file", await fileToField(await compressImage(photo.file, { maxSide: 1600, quality: 0.8 })));
      fd.append("publish", publish ? "1" : "0");
      const res = await fetch("/api/chat/photo", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo enviar la foto.");
      if (data.id && data.token && (!conv || conv.id !== data.id)) { const c = { id: data.id, token: data.token }; setConv(c); saveConv(c); }
      if (data.status) setStatus(data.status);
      merge(data.messages ?? []);
      URL.revokeObjectURL(photo.url); setPhoto(null);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function handoff() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = await post({ action: "handoff" });
      await poll({ id: data.id, token: data.token }, lastAt);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function endHuman() {
    if (!conv) return;
    try { await post({ action: "end" }); await poll(conv, lastAt); } catch { /* ignorar */ }
  }

  async function reset() {
    if (conv && (status === "waiting" || status === "active")) await endHuman();
    saveConv(null); setConv(null); setMsgs([]); setStatus("bot"); setAdminName(null); setError(null);
  }

  const human = status === "waiting" || status === "active";
  const shown = [GREETING, ...msgs];
  const lastBot = [...msgs].reverse().find((m) => m.role !== "user");
  const offerHandoff = !human && !busy && lastBot?.role === "bot" && /\[ASESOR\]/.test(lastBot.content);

  if (community) return null; // con el chat de los doshis abierto no se muestra el botón del asesor
  return (
    <>
      {!open && unread > 0 && msgs.some((m) => hasPdf(m) && m.createdAt > loadSeen()) && (
        <button type="button" onClick={() => setOpen(true)} className="fixed bottom-[4.75rem] right-4 z-40 max-w-[260px] rounded-2xl rounded-br-sm border border-doshi-200 bg-white px-3.5 py-2 text-left text-sm font-semibold text-gray-800 shadow-lg sm:bottom-[5.5rem] sm:right-6">
          📄 Te envié el comprobante de tu compra. <span className="text-doshi-700 underline">Ver</span>
        </button>
      )}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir chat de ayuda"
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-doshi-600 py-2 pl-2 pr-4 font-bold text-white shadow-lg shadow-doshi-900/30 transition hover:bg-doshi-700 sm:bottom-6 sm:right-6"
        >
          <ChatMark box={36} />
          {human ? "Chat con asesor" : "¿Te ayudo?"}
          {unread > 0 && <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-pink-500 px-1.5 text-xs font-black">{unread}</span>}
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Chat de atención al cliente"
          style={vp ? { height: vp.h, top: vp.top, bottom: "auto" } : undefined}
          className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] flex-col overflow-hidden bg-white pb-[env(safe-area-inset-bottom)] sm:inset-auto sm:pb-0 sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[calc(100vh-3rem)] sm:w-[390px] sm:rounded-2xl sm:border sm:border-doshi-100 sm:shadow-2xl"
        >
          <header className={`flex shrink-0 items-center gap-3 px-4 py-3 text-white sm:rounded-t-2xl ${human ? "bg-gradient-to-r from-emerald-700 to-emerald-500" : "bg-gradient-to-r from-doshi-700 to-doshi-500"}`}>
            {human ? <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-xl">🙋</span> : <ChatMark box={40} />}
            <div className="min-w-0 flex-1">
              <p className="truncate font-black leading-tight">{status === "active" ? (adminName ?? "Asesor") : status === "waiting" ? "Esperando un asesor…" : `${brandTexts.chatName} · Asistente`}</p>
              <p className="text-xs text-white/80">{status === "active" ? "Asesor de Doshi Store" : status === "waiting" ? "Te responderemos en este chat" : "Asistente con IA"}</p>
            </div>
            <button type="button" onClick={reset} className="rounded-lg px-2 py-1 text-xs font-semibold text-white/90 hover:bg-white/15" title="Empezar una conversación nueva">Nuevo chat</button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar chat" className="grid h-8 w-8 place-items-center rounded-lg text-xl hover:bg-white/15">×</button>
          </header>

          <div ref={list} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-doshi-50/40 px-3 py-4 text-sm">
            {shown.map((m) => {
              if (m.role === "system") return <p key={m.id} className="mx-auto max-w-[90%] rounded-xl bg-gray-100 px-3 py-2 text-center text-xs text-gray-600">{m.content}</p>;
              const mine = m.role === "user";
              return (
                <div key={m.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                  <div className={`max-w-[85%] space-y-0.5 rounded-2xl px-3.5 py-2 leading-relaxed ${mine ? "rounded-br-sm bg-doshi-600 text-white" : m.role === "admin" ? "rounded-bl-sm border border-emerald-200 bg-emerald-50 text-gray-800" : "rounded-bl-sm border border-doshi-100 bg-white text-gray-800"}`}>
                    {m.role === "admin" && <p className="text-[11px] font-black text-emerald-700">{m.authorName ?? "Asesor"} · Asesor</p>}
                    {mine ? <UserText text={m.content} /> : <Rich text={m.content} />}
                  </div>
                </div>
              );
            })}
            {busy && !human && (
              <div className="flex justify-start">
                <div className="flex gap-1 rounded-2xl rounded-bl-sm border border-doshi-100 bg-white px-4 py-3" aria-label="Escribiendo">
                  {[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-doshi-400" style={{ animationDelay: `${d}ms` }} />)}
                </div>
              </div>
            )}
            {offerHandoff && (
              <div className="flex justify-center">
                <button type="button" onClick={handoff} className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-black text-white shadow hover:bg-emerald-700">🙋 Hablar con un asesor</button>
              </div>
            )}
            {msgs.length === 0 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-doshi-200 bg-white px-3 py-1.5 text-xs font-semibold text-doshi-700 hover:bg-doshi-50">{s}</button>
                ))}
              </div>
            )}
            {error && <p className="text-center text-xs font-semibold text-red-600">{error}</p>}
          </div>

          {photo && (
            <div className="shrink-0 border-t border-doshi-100 bg-doshi-50/60 p-3">
              <div className="flex gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="Foto a enviar" className="h-20 w-20 shrink-0 rounded-lg border object-cover" />
                <div className="min-w-0 flex-1 text-xs">
                  <label className="flex cursor-pointer items-start gap-2 text-gray-700">
                    <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-doshi-600" />
                    <span>Autorizo a Doshi Store a publicar esta foto en sus redes sociales (sin mis datos personales).</span>
                  </label>
                  <p className="mt-1 text-[11px] text-gray-500">La foto se guarda solo 5 días.</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => { URL.revokeObjectURL(photo.url); setPhoto(null); }} className="btn-secondary px-3 py-1.5 text-xs">Cancelar</button>
                    <button type="button" onClick={sendPhoto} disabled={busy} className="btn-primary px-3 py-1.5 text-xs">{busy ? "Enviando…" : "📷 Enviar foto"}</button>
                  </div>
                </div>
              </div>
            </div>
          )}
          <form className="relative flex shrink-0 items-end gap-2 border-t border-doshi-100 p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) sendProof(f); }} />
            <input ref={photoRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { if (photo) URL.revokeObjectURL(photo.url); setPhoto({ file: f, url: URL.createObjectURL(f) }); setPublish(true); } }} />
            {attach && (
              <div role="menu" className="absolute bottom-full left-3 z-10 mb-2 w-64 overflow-hidden rounded-xl border border-doshi-100 bg-white text-sm shadow-xl">
                <button type="button" role="menuitem" onClick={() => { setAttach(false); photoRef.current?.click(); }} className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-doshi-50">📷 <span><b>Enviar una foto</b><span className="block text-xs text-gray-500">Por ejemplo, de tu pedido recibido</span></span></button>
                <button type="button" role="menuitem" onClick={() => { setAttach(false); fileRef.current?.click(); }} className="flex w-full items-center gap-2 border-t px-3 py-2.5 text-left hover:bg-doshi-50">🧾 <span><b>Comprobante de pago</b><span className="block text-xs text-gray-500">Foto o PDF de tu transferencia</span></span></button>
              </div>
            )}
            <button type="button" onClick={() => setAttach((a) => !a)} disabled={busy} title="Adjuntar foto o comprobante" aria-label="Adjuntar foto o comprobante" aria-expanded={attach}
              className="grid h-[44px] w-10 shrink-0 place-items-center rounded-xl border border-doshi-200 text-lg text-doshi-700 hover:bg-doshi-50 disabled:opacity-50">📎</button>
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              maxLength={1000}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
              placeholder={human ? "Escribe tu mensaje al asesor…" : "Escribe tu pregunta…"}
              className="max-h-28 min-h-[44px] min-w-0 flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2.5 text-base sm:text-sm focus:border-doshi-500 focus:outline-none focus:ring-2 focus:ring-doshi-200"
            />
            <button type="submit" disabled={busy || !text.trim()} className="btn-primary h-[44px] shrink-0 px-4 disabled:opacity-50" aria-label="Enviar">➤</button>
          </form>
          <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2 text-[11px] text-gray-400">
            {human
              ? <button type="button" onClick={endHuman} className="font-semibold text-gray-500 underline hover:text-red-600">Terminar chat con el asesor</button>
              : <button type="button" onClick={handoff} disabled={busy} className="font-semibold text-emerald-700 underline hover:text-emerald-800">🙋 Hablar con un asesor</button>}
            <span>{human ? "Atención humana" : "Respuestas generadas por IA"}</span>
          </div>
        </section>
      )}
    </>
  );
}
