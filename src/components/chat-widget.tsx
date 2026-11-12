"use client";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { DoshiMark } from "@/components/logo";

type Msg = { role: "user" | "assistant"; content: string };

const KEY = "doshi_chat";
const GREETING: Msg = { role: "assistant", content: "¡Hola! Soy **Doshi** 🐾, el asistente de la tienda. Te ayudo con productos, precios, envíos, pagos y el estado de tus pedidos. ¿Qué necesitas?" };
const SUGGESTIONS = ["¿Qué me recomiendas para regalar?", "¿Dónde está mi pedido?", "¿Cuánto cuesta el envío?", "¿Cómo puedo pagar?"];

/** Convierte **negrita** y [texto](/ruta) en elementos seguros (solo enlaces internos de la tienda). */
function inline(text: string, keyBase: string) {
  const out: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) { const k = `${keyBase}-${i++}`; out.push(<b key={k}>{inline(m[1], k)}</b>); }
    else if (m[3].startsWith("/") && !m[3].startsWith("//")) out.push(<Link key={`${keyBase}-${i++}`} href={m[3]} className="font-bold text-doshi-700 underline underline-offset-2">{m[2]}</Link>);
    else out.push(m[2]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Rich({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((l, i) => {
        const bullet = /^\s*[-*•]\s+/.test(l);
        const content = inline(l.replace(/^\s*[-*•]\s+/, ""), `l${i}`);
        if (!l.trim()) return <div key={i} className="h-1.5" />;
        return bullet
          ? <div key={i} className="flex gap-1.5"><span>•</span><span>{content}</span></div>
          : <Fragment key={i}><p>{content}</p></Fragment>;
      })}
    </>
  );
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([GREETING]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // La conversación se conserva mientras la pestaña esté abierta
  useEffect(() => {
    try { const s = sessionStorage.getItem(KEY); if (s) { const v = JSON.parse(s); if (Array.isArray(v) && v.length) setMsgs(v); } } catch { /* sin almacenamiento */ }
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-40))); } catch { /* sin almacenamiento */ }
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 50); }, [open]);

  async function send(raw: string) {
    const content = raw.trim().slice(0, 1000);
    if (!content || busy) return;
    const next = [...msgs, { role: "user" as const, content }];
    setMsgs(next);
    setText("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.filter((m) => m !== GREETING && m.content !== GREETING.content) }),
      });
      const data = await res.json().catch(() => ({}));
      setMsgs((m) => [...m, { role: "assistant", content: data.reply || data.error || "No pude responder, intenta de nuevo." }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Parece que no hay conexión. Intenta de nuevo en un momento." }]);
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    setMsgs([GREETING]);
    try { sessionStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir chat de ayuda"
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-doshi-600 py-2 pl-2 pr-4 font-bold text-white shadow-lg shadow-doshi-900/30 transition hover:bg-doshi-700 sm:bottom-6 sm:right-6"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white"><DoshiMark className="h-7 w-7" /></span>
          ¿Te ayudo?
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Chat de atención al cliente"
          className="fixed inset-0 z-50 flex flex-col bg-white sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[calc(100vh-3rem)] sm:w-[390px] sm:rounded-2xl sm:border sm:border-doshi-100 sm:shadow-2xl"
        >
          <header className="flex items-center gap-3 bg-gradient-to-r from-doshi-700 to-doshi-500 px-4 py-3 text-white sm:rounded-t-2xl">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-white"><DoshiMark className="h-8 w-8" /></span>
            <div className="min-w-0 flex-1">
              <p className="font-black leading-tight">Doshi · Asistente</p>
              <p className="text-xs text-doshi-100">Asistente con IA</p>
            </div>
            <button type="button" onClick={clear} className="rounded-lg px-2 py-1 text-xs font-semibold text-doshi-50 hover:bg-white/15" title="Empezar una conversación nueva">Nuevo chat</button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar chat" className="grid h-8 w-8 place-items-center rounded-lg text-xl hover:bg-white/15">×</button>
          </header>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto bg-doshi-50/40 px-3 py-4 text-sm">
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={`max-w-[85%] space-y-0.5 rounded-2xl px-3.5 py-2 leading-relaxed ${m.role === "user" ? "rounded-br-sm bg-doshi-600 text-white" : "rounded-bl-sm border border-doshi-100 bg-white text-gray-800"}`}>
                  {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <Rich text={m.content} />}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="flex gap-1 rounded-2xl rounded-bl-sm border border-doshi-100 bg-white px-4 py-3" aria-label="Escribiendo">
                  {[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-doshi-400" style={{ animationDelay: `${d}ms` }} />)}
                </div>
              </div>
            )}
            {msgs.length === 1 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-doshi-200 bg-white px-3 py-1.5 text-xs font-semibold text-doshi-700 hover:bg-doshi-50">{s}</button>
                ))}
              </div>
            )}
          </div>

          <form
            className="flex items-end gap-2 border-t border-doshi-100 p-3"
            onSubmit={(e) => { e.preventDefault(); send(text); }}
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              maxLength={1000}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
              placeholder="Escribe tu pregunta…"
              className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:border-doshi-500 focus:outline-none focus:ring-2 focus:ring-doshi-200"
            />
            <button type="submit" disabled={busy || !text.trim()} className="btn-primary h-[42px] px-4 disabled:opacity-50" aria-label="Enviar">➤</button>
          </form>
          <p className="pb-2 text-center text-[10px] text-gray-400">Las respuestas las genera una IA y pueden tener errores.</p>
        </section>
      )}
    </>
  );
}
