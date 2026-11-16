"use client";
import { useCallback, useEffect, useState } from "react";

const money = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
const date = (d: string | null) => (d ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" }).format(new Date(d)) : "—");
const dt = (d: string) => new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(d));

/* ───────────── Cupones ───────────── */
type Coupon = { id: string; code: string; type: "percent" | "fixed"; value: number; minSubtotal: number; categoryName: string | null; startsAt: string | null; endsAt: string | null; maxUses: number | null; uses: number; active: boolean; createdBy: string | null; description: string | null };

export function CouponsPanel() {
  const [rows, setRows] = useState<Coupon[]>([]);
  const [cats, setCats] = useState<{ id: string; name: string }[]>([]);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
  const [f, setF] = useState({ codigo: "", tipo: "porcentaje", valor: "10", minimo_compra: "", categoria: "", fin: in30, max_usos: "", descripcion: "" });

  const load = useCallback(() => fetch("/api/admin/coupons", { cache: "no-store" }).then((r) => r.json()).then((d) => { setRows(d.coupons ?? []); setCats(d.categories ?? []); }), []);
  useEffect(() => { load(); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    const coupon = { codigo: f.codigo, tipo: f.tipo, valor: Number(f.valor), fin: f.fin,
      ...(f.minimo_compra ? { minimo_compra: Number(f.minimo_compra) } : {}), ...(f.categoria ? { categoria: f.categoria } : {}),
      ...(f.max_usos ? { max_usos: Number(f.max_usos) } : {}), ...(f.descripcion ? { descripcion: f.descripcion } : {}) };
    const r = await fetch("/api/admin/coupons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ coupon }) }).then((x) => x.json());
    setMsg(r.ok ? { t: r.result } : { t: r.error, bad: true });
    if (r.ok) { setF({ ...f, codigo: "", descripcion: "" }); load(); }
  }
  async function act(id: string, action: "toggle" | "delete") {
    if (action === "delete" && !confirm("¿Borrar este cupón?")) return;
    await fetch("/api/admin/coupons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id }) }); load();
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: k === "codigo" ? e.target.value.toUpperCase() : e.target.value });

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="card grid grid-cols-2 gap-3 p-4 md:grid-cols-6">
        <p className="col-span-2 font-black text-doshi-950 md:col-span-6">Crear cupón manualmente</p>
        <label className="col-span-2"><span className="label">Código</span><input className="input" value={f.codigo} onChange={set("codigo")} placeholder="DOSHI10" maxLength={20} required /></label>
        <label><span className="label">Tipo</span><select className="input" value={f.tipo} onChange={set("tipo")}><option value="porcentaje">%</option><option value="valor_fijo">$ fijo</option></select></label>
        <label><span className="label">Valor</span><input className="input" type="number" value={f.valor} onChange={set("valor")} required /></label>
        <label className="col-span-2"><span className="label">Vence</span><input className="input" type="date" min={today} value={f.fin} onChange={set("fin")} required /></label>
        <label className="col-span-2"><span className="label">Categoría (opcional)</span><select className="input" value={f.categoria} onChange={set("categoria")}><option value="">Toda la tienda</option>{cats.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}</select></label>
        <label><span className="label">Compra mínima</span><input className="input" type="number" value={f.minimo_compra} onChange={set("minimo_compra")} placeholder="0" /></label>
        <label><span className="label">Máx. usos</span><input className="input" type="number" value={f.max_usos} onChange={set("max_usos")} placeholder="∞" /></label>
        <div className="col-span-2 flex items-end"><button className="btn-primary w-full">Crear cupón</button></div>
        {msg && <p className={`col-span-2 text-sm font-semibold md:col-span-6 ${msg.bad ? "text-red-600" : "text-emerald-700"}`}>{msg.t}</p>}
        <p className="col-span-2 text-xs text-gray-400 md:col-span-6">Reglas: máximo 50% o $50.000 y máximo 60 días. Los usos se cuentan cuando el pedido queda pagado.</p>
      </form>

      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[720px]">
          <thead className="bg-gray-50"><tr><th className="th">Código</th><th className="th">Descuento</th><th className="th">Aplica a</th><th className="th">Vence</th><th className="th">Usos</th><th className="th">Estado</th><th className="th"></th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.length === 0 && <tr><td colSpan={7} className="td text-center text-gray-500">Aún no hay cupones. Créalos aquí o pídeselos al agente.</td></tr>}
            {rows.map((c) => {
              const expired = c.endsAt && new Date(c.endsAt).getTime() < Date.now();
              return (
                <tr key={c.id}>
                  <td className="td"><b className="font-mono">{c.code}</b>{c.createdBy?.startsWith("agente") && <span className="ml-1 text-[11px] text-doshi-600">🤖</span>}</td>
                  <td className="td">{c.type === "percent" ? `${c.value}%` : money(c.value)}{c.minSubtotal ? <span className="block text-xs text-gray-500">desde {money(c.minSubtotal)}</span> : null}</td>
                  <td className="td">{c.categoryName ?? "Toda la tienda"}</td>
                  <td className="td">{date(c.endsAt)}</td>
                  <td className="td">{c.uses}{c.maxUses ? ` / ${c.maxUses}` : ""}</td>
                  <td className="td"><span className={`badge ${!c.active ? "bg-gray-200 text-gray-700" : expired ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{!c.active ? "Inactivo" : expired ? "Vencido" : "Activo"}</span></td>
                  <td className="td whitespace-nowrap text-right">
                    <button type="button" onClick={() => act(c.id, "toggle")} className="btn-ghost px-2 py-1 text-xs">{c.active ? "Desactivar" : "Activar"}</button>
                    <button type="button" onClick={() => act(c.id, "delete")} className="px-2 py-1 text-xs text-red-600 hover:underline">Borrar</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ───────────── Barra de promoción ───────────── */
type Promo = { text: string; active: boolean; link?: string | null; endsAt?: string | null; style?: "doshi" | "pink" | "dark" };
const STYLE: Record<string, string> = { doshi: "bg-doshi-600 text-white", pink: "bg-pink-500 text-white", dark: "bg-doshi-950 text-doshi-100" };

export function PromoPanel() {
  const [p, setP] = useState<Promo>({ text: "", active: false, link: "", endsAt: "", style: "doshi" });
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  useEffect(() => { fetch("/api/admin/promo", { cache: "no-store" }).then((r) => r.json()).then((d) => d.promo && setP({ ...d.promo, endsAt: d.promo.endsAt?.slice(0, 10) ?? "", link: d.promo.link ?? "" })); }, []);
  async function save(active: boolean) {
    setMsg(null);
    const r = await fetch("/api/admin/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...p, active, link: p.link || null, endsAt: p.endsAt || null }) }).then((x) => x.json());
    if (r.ok) { setP({ ...p, active }); setMsg({ t: active ? "Barra publicada en la tienda ✔" : "Barra quitada de la tienda ✔" }); } else setMsg({ t: r.error, bad: true });
  }
  return (
    <div className="card max-w-3xl space-y-4 p-5">
      <div>
        <p className="font-black text-doshi-950">Barra de promoción</p>
        <p className="text-sm text-gray-500">Se muestra arriba en todas las páginas de la tienda. También puedes pedírsela al agente.</p>
      </div>
      <div className={`rounded-xl px-4 py-2 text-center text-sm font-bold ${STYLE[p.style ?? "doshi"]}`}>{p.text || "Vista previa de la barra"}</div>
      <label className="block"><span className="label">Texto ({p.text.length}/120)</span><input className="input" maxLength={120} value={p.text} onChange={(e) => setP({ ...p, text: e.target.value })} placeholder="🎄 Envío gratis desde $150.000 hasta el 24 de diciembre" /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label><span className="label">Enlace (opcional)</span><input className="input" value={p.link ?? ""} onChange={(e) => setP({ ...p, link: e.target.value })} placeholder="/?categoria=mugs" /></label>
        <label><span className="label">Se quita sola el</span><input className="input" type="date" value={p.endsAt ?? ""} onChange={(e) => setP({ ...p, endsAt: e.target.value })} /></label>
        <label><span className="label">Color</span><select className="input" value={p.style} onChange={(e) => setP({ ...p, style: e.target.value as Promo["style"] })}><option value="doshi">Morado Doshi</option><option value="pink">Rosado</option><option value="dark">Oscuro</option></select></label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={() => save(true)}>{p.active ? "Guardar cambios" : "Publicar barra"}</button>
        {p.active && <button type="button" className="btn-secondary" onClick={() => save(false)}>Quitar de la tienda</button>}
        <span className={`badge ${p.active ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"}`}>{p.active ? "Visible en la tienda" : "No visible"}</span>
      </div>
      {msg && <p className={`text-sm font-semibold ${msg.bad ? "text-red-600" : "text-emerald-700"}`}>{msg.t}</p>}
    </div>
  );
}

/* ───────────── Historial del agente (traces) ───────────── */
type Step = { t: number; kind: string; name?: string; data?: Record<string, unknown> };
type Run = { id: string; adminName: string | null; input: string; agent: string | null; route: string | null; status: "ok" | "error" | "blocked"; error: string | null; steps: Step[]; llmCalls: number; ms: number; createdAt: string };
const KIND: Record<string, string> = { coordinador: "🧭 Coordinador eligió", guardrail: "🛡️ Regla de seguridad", herramienta: "🔧 Usó herramienta", resultado: "📦 Resultado de", texto: "💬 Respondió", error: "❌ Error" };

export function RunsPanel() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => fetch("/api/admin/agent/runs", { cache: "no-store" }).then((r) => r.json()).then((d) => setRuns(d.runs ?? [])), []);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between"><p className="text-sm text-gray-500">Cada pedido al agente queda registrado paso a paso: qué especialista lo atendió, qué herramientas usó y cuánto tardó.</p><button type="button" onClick={load} className="btn-ghost px-3 py-1.5 text-xs">↻ Actualizar</button></div>
      {runs.length === 0 && <p className="card p-6 text-center text-sm text-gray-500">Todavía no hay ejecuciones.</p>}
      {runs.map((r) => (
        <div key={r.id} className="card overflow-hidden p-0">
          <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-doshi-50">
            <span className={`badge ${r.status === "ok" ? "bg-emerald-100 text-emerald-800" : r.status === "blocked" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>{r.status === "ok" ? "OK" : r.status === "blocked" ? "Bloqueado" : "Error"}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-800">{r.input}</span>
            <span className="text-xs text-gray-500">{r.agent ?? "—"} · {r.llmCalls} llamadas IA · {(r.ms / 1000).toFixed(1)} s · {dt(r.createdAt)}</span>
          </button>
          {open === r.id && (
            <div className="space-y-1.5 border-t bg-gray-50 px-4 py-3 text-xs">
              {r.route && <p className="text-gray-600"><b>Motivo del coordinador:</b> {r.route}</p>}
              {r.steps.map((s, i) => (
                <div key={i} className="rounded-lg bg-white px-3 py-2">
                  <p className="font-bold text-gray-800">{KIND[s.kind] ?? s.kind} {s.name && <code className="text-doshi-700">{s.name}</code>} <span className="font-normal text-gray-400">+{(s.t / 1000).toFixed(1)} s</span></p>
                  {s.data && <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all text-[11px] text-gray-500">{JSON.stringify(s.data, null, 1)}</pre>}
                </div>
              ))}
              {r.error && <p className="font-semibold text-red-600">{r.error}</p>}
              <p className="text-gray-400">Por: {r.adminName ?? "—"}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
