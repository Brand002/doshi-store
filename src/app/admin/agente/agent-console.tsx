"use client";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { PromoImageCard, type ImageSpec } from "./promo-canvas";

type Attachment = { kind: "action"; id: string } | { kind: "image"; spec: ImageSpec };
type Msg = { id: string; role: "user" | "assistant"; content: string; agent: string | null; attachments: Attachment[]; runId: string | null; createdAt: string };
type Action = { id: string; type: string; summary: string; status: "pending" | "done" | "discarded" | "failed"; result: string | null };
type Conv = { id: string; title: string; updatedAt: string };

const AGENTS: Record<string, string> = { coordinador: "🧭 Coordinador", redes: "📱 Redes", promociones: "💸 Promociones", analisis: "📊 Análisis", diseno: "🖼️ Diseño", campana: "🎯 Campañas" };
const QUICK = [
  { label: "📱 Post para Instagram", text: "Escribe un post para Instagram del producto más vendido, con 3 variantes y hashtags." },
  { label: "🗓️ Plan de la semana", text: "Arma el plan de contenido de los próximos 7 días para Instagram y TikTok." },
  { label: "💸 Sugerir promoción", text: "Revisa ventas y stock y sugiéreme la mejor promoción para esta semana." },
  { label: "🎟️ Crear cupón", text: "Propón un cupón de bienvenida del 10% válido por 30 días." },
  { label: "🖼️ Imagen para historia", text: "Prepara una imagen tipo historia del producto más nuevo." },
  { label: "📊 ¿Qué se vende menos?", text: "¿Qué productos se venden menos en los últimos 30 días y qué hago con ellos?" },
  { label: "🎯 Campaña de temporada", text: "Arma una campaña completa para la próxima fecha especial: promoción, posts e imágenes." },
  { label: "💬 Mensaje para clientes", text: "Escribe un mensaje de WhatsApp para avisar a los clientes de las novedades de la tienda." },
];

/* Texto con **negrita**, listas, títulos y enlaces internos */
function inline(text: string, k: string): React.ReactNode[] {
  const out: React.ReactNode[] = []; const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g; let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<b key={`${k}${i++}`}>{inline(m[1], `${k}${i}`)}</b>);
    else if (m[3].startsWith("/")) out.push(<Link key={`${k}${i++}`} href={m[3]} target="_blank" className="font-bold text-doshi-700 underline">{m[2]}</Link>);
    else out.push(m[2]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
function Rich({ text }: { text: string }) {
  return <>{text.split("\n").map((l, i) => {
    if (!l.trim()) return <div key={i} className="h-2" />;
    const h = l.match(/^#{1,4}\s+(.*)/); if (h) return <p key={i} className="pt-1 font-black text-doshi-950">{inline(h[1], `h${i}`)}</p>;
    const b = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (b) return <div key={i} className="flex gap-2 pl-1"><span className="text-doshi-500">•</span><span>{inline(b[1], `b${i}`)}</span></div>;
    return <Fragment key={i}><p>{inline(l, `p${i}`)}</p></Fragment>;
  })}</>;
}

function ActionCard({ a, onDecide }: { a: Action; onDecide: (id: string, d: "confirm" | "discard") => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const tone = a.status === "done" ? "border-emerald-300 bg-emerald-50" : a.status === "failed" ? "border-red-300 bg-red-50" : a.status === "discarded" ? "border-gray-100 bg-gray-50 opacity-70" : "border-amber-300 bg-amber-50";
  return (
    <div className={`rounded-2xl border p-3 text-sm ${tone}`}>
      <p className="text-[11px] font-black uppercase tracking-wider text-gray-500">{a.status === "pending" ? "⚠️ Requiere tu confirmación" : a.status === "done" ? "✓ Aplicado" : a.status === "failed" ? "No se pudo aplicar" : "Descartado"}</p>
      <p className="font-bold text-gray-900">{a.summary}</p>
      {a.result && <p className="mt-1 text-xs text-gray-600">{a.result}</p>}
      {a.status === "pending" && (
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={busy} className="btn-primary px-3 py-1.5 text-xs" onClick={async () => { setBusy(true); await onDecide(a.id, "confirm"); setBusy(false); }}>Confirmar y aplicar</button>
          <button type="button" disabled={busy} className="btn-ghost px-3 py-1.5 text-xs" onClick={async () => { setBusy(true); await onDecide(a.id, "discard"); setBusy(false); }}>Descartar</button>
        </div>
      )}
    </div>
  );
}

export function AgentConsole() {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pendingUser, setPendingUser] = useState<string | null>(null);
  const [showList, setShowList] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const loadConvs = useCallback(() => fetch("/api/admin/agent", { cache: "no-store" }).then((r) => r.json()).then((d) => setConvs(d.conversations ?? [])).catch(() => {}), []);
  useEffect(() => { loadConvs(); }, [loadConvs]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [msgs.length, busy]);

  async function open(id: string | null) {
    setCurrent(id); setErr(null); setShowList(false);
    if (!id) { setMsgs([]); setActions([]); return; }
    const d = await fetch(`/api/admin/agent/${id}`, { cache: "no-store" }).then((r) => r.json());
    setMsgs(d.messages ?? []); setActions(d.actions ?? []);
  }

  async function send(raw: string) {
    const message = raw.trim();
    if (!message || busy) return;
    setText(""); setErr(null); setBusy(true); setPendingUser(message);
    const r = await fetch("/api/admin/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversationId: current, message }) });
    const d = await r.json().catch(() => ({ error: "El agente tardó demasiado. Intenta con un pedido más corto." }));
    setBusy(false); setPendingUser(null);
    if (!r.ok) { setErr(d.error ?? "Error"); setText(message); return; }
    setCurrent(d.conversationId); setMsgs(d.messages); setActions(d.actions); loadConvs();
  }

  async function decide(id: string, decision: "confirm" | "discard") {
    const r = await fetch(`/api/admin/agent/actions/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision }) });
    const d = await r.json();
    setActions((as) => as.map((a) => (a.id === id ? { ...a, status: d.status ?? a.status, result: d.result ?? d.error ?? a.result } : a)));
  }

  async function remove(id: string) {
    if (!confirm("¿Borrar esta conversación?")) return;
    await fetch(`/api/admin/agent/${id}`, { method: "DELETE" });
    if (current === id) open(null);
    loadConvs();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
      {/* Conversaciones (memoria) */}
      <aside className={`card h-fit p-2 ${showList ? "" : "hidden lg:block"}`}>
        <button type="button" onClick={() => open(null)} className="btn-primary mb-2 w-full py-2 text-sm">＋ Nueva conversación</button>
        <ul className="max-h-[60vh] space-y-0.5 overflow-y-auto">
          {convs.length === 0 && <li className="p-3 text-center text-xs text-gray-500">Aún no hay conversaciones.</li>}
          {convs.map((c) => (
            <li key={c.id} className={`group flex items-center gap-1 rounded-lg ${current === c.id ? "bg-doshi-50" : "hover:bg-doshi-50"}`}>
              <button type="button" onClick={() => open(c.id)} className="min-w-0 flex-1 truncate px-2.5 py-2 text-left text-sm font-semibold text-gray-800">{c.title}</button>
              <button type="button" onClick={() => remove(c.id)} className="px-2 text-xs text-gray-400 opacity-0 hover:text-red-600 group-hover:opacity-100" title="Borrar">✕</button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="card flex h-[74vh] min-h-[520px] flex-col overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b px-4 py-2.5">
          <button type="button" className="btn-ghost px-2 py-1 text-xs lg:hidden" onClick={() => setShowList((v) => !v)}>☰ Conversaciones</button>
          <p className="min-w-0 flex-1 truncate text-sm font-bold text-gray-700">{convs.find((c) => c.id === current)?.title ?? "Nueva conversación"}</p>
          <span className="hidden text-[11px] text-gray-400 sm:inline">Coordinador → 📱 Redes · 💸 Promociones · 📊 Análisis · 🖼️ Diseño · 🎯 Campañas</span>
        </div>

        <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto bg-gray-50/60 px-4 py-4 text-sm">
          {msgs.length === 0 && !pendingUser && (
            <div className="mx-auto max-w-xl space-y-4 py-6 text-center">
              <p className="text-4xl">📣</p>
              <p className="text-lg font-black text-doshi-950">¿Qué quieres promocionar hoy?</p>
              <p className="text-gray-500">El agente usa tus productos, precios y ventas reales. Todo lo que cambie la tienda (cupones, barra de promoción) te pide confirmación.</p>
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK.map((q) => <button key={q.label} type="button" onClick={() => send(q.text)} className="rounded-full border border-doshi-200 bg-white px-3 py-1.5 text-xs font-semibold text-doshi-700 hover:bg-doshi-50">{q.label}</button>)}
              </div>
            </div>
          )}
          {msgs.map((m) => m.role === "user" ? (
            <div key={m.id} className="flex justify-end"><p className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-doshi-600 px-3.5 py-2 text-white">{m.content}</p></div>
          ) : (
            <div key={m.id} className="flex justify-start">
              <div className="max-w-[92%] space-y-2">
                <p className="text-[11px] font-black text-doshi-700">{AGENTS[m.agent ?? ""] ?? "Agente"}</p>
                <div className="space-y-1 rounded-2xl rounded-bl-sm border border-doshi-100 bg-white px-4 py-3 leading-relaxed text-gray-800"><Rich text={m.content} /></div>
                {m.attachments.filter((a) => a.kind === "action").map((a) => { const act = actions.find((x) => x.id === (a as { id: string }).id); return act ? <ActionCard key={act.id} a={act} onDecide={decide} /> : null; })}
                {m.attachments.some((a) => a.kind === "image") && (
                  <div className="flex flex-wrap gap-3">{m.attachments.filter((a) => a.kind === "image").map((a, i) => <PromoImageCard key={i} spec={(a as { spec: ImageSpec }).spec} />)}</div>
                )}
              </div>
            </div>
          ))}
          {pendingUser && (
            <>
              <div className="flex justify-end"><p className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-doshi-600 px-3.5 py-2 text-white">{pendingUser}</p></div>
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
                <span className="flex gap-1">{[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-doshi-400" style={{ animationDelay: `${d}ms` }} />)}</span>
                El coordinador está repartiendo el trabajo… (puede tardar unos segundos)
              </div>
            </>
          )}
          {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
        </div>

        {msgs.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto border-t px-3 pt-2">
            {QUICK.slice(0, 6).map((q) => <button key={q.label} type="button" disabled={busy} onClick={() => send(q.text)} className="shrink-0 rounded-full border border-doshi-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-doshi-700 hover:bg-doshi-50">{q.label}</button>)}
          </div>
        )}
        <form className="flex items-end gap-2 p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <textarea rows={2} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
            placeholder="Ej: arma la campaña de Navidad con un cupón del 15% en mugs" className="input min-h-[52px] flex-1 resize-none" />
          <button type="submit" disabled={busy || !text.trim()} className="btn-primary h-[52px] px-5">{busy ? "…" : "Enviar"}</button>
        </form>
      </section>
    </div>
  );
}
