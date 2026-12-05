"use client";
import { Spinner } from "@/components/forms/submit-button";
import { CopyIcon, DownloadIcon, PencilIcon, PrinterIcon, TrashIcon } from "@/components/icons";

// Botones de acción de cada guía: todos del mismo alto, con ícono y sin partirse en dos líneas
const ACT = "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold shadow-sm transition disabled:opacity-50";
const ACT2 = "border-doshi-200 bg-white text-doshi-800 hover:border-doshi-300 hover:bg-doshi-50 dark:border-[#463a66] dark:bg-[#211936] dark:text-[#dcc9ff]";
const ICO = "h-4 w-4 shrink-0";
const SQ = "w-9 justify-center !px-0"; // botón cuadrado solo con ícono (el nombre sale al pasar el mouse)
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { GuideParty, GuidePackage } from "@/db/schema";
import { GUIDE_STATUSES } from "@/lib/guide-statuses";
import {
  CARRIERS, COUNTRIES, CURRENCIES, DEPARTAMENTOS, SERVICES, emptyPackage, emptyParty, fdate, makeTracking, money, validateGuide, volKg,
  type GuideForm,
} from "@/lib/guides";
import { deleteGuideAction, saveGuideAction, saveSenderAction, setGuideStatusAction } from "@/app/actions/shipments";
import { ShippingLabel } from "./shipping-label";
import { downloadGuidePdf } from "./guide-pdf";
import { PAPER_SIZES, PrintGuide, loadPaper, savePaper, type PaperSize, type PrintJob } from "./print-guide";

export type GuideRow = {
  id: string; tracking: string; status: string; createdAt: string; orderId: string | null; orderRef: string | null; autoCreated: boolean;
  form: GuideForm;
};

const STATUS_STYLE: Record<string, string> = {
  "Generada": "text-gray-600 border-gray-300",
  "Despachada": "text-sky-700 border-sky-300",
  "En tránsito": "text-amber-700 border-amber-300",
  "Entregada": "text-emerald-700 border-emerald-300",
  "Devuelta": "text-red-700 border-red-300",
};

const newForm = (sender: GuideParty): GuideForm => ({
  carrier: "Servientrega", service: "ESTÁNDAR", payment: "contado", codAmount: "", notes: "",
  sender, recipient: emptyParty(), pkg: emptyPackage(),
});

export function GuidesManager({ history, sender, initial, initialNote, autoPrint = false }: {
  history: GuideRow[]; sender: GuideParty; initial: GuideForm | null; initialNote: string | null; autoPrint?: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<GuideForm>(initial ?? newForm(sender));
  // El número de guía de prueba y la fecha se generan en el navegador (evita diferencias con el servidor)
  const [draftTrk, setDraftTrk] = useState(initial?.tracking ?? "");
  const [now, setNow] = useState("");
  const [printJob, setPrintJob] = useState<PrintJob>(null);
  const [paper, setPaper] = useState<PaperSize>("4x6");
  useEffect(() => { setPaper(loadPaper()); }, []);
  useEffect(() => {
    setNow(new Date().toISOString());
    if (!initial?.tracking) setDraftTrk(makeTracking());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(initialNote ? { text: initialNote } : null);
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("Todas");
  const [senderOpen, setSenderOpen] = useState(false);

  const editing = !!form.id;
  const createdAt = useMemo(() => history.find((h) => h.id === form.id)?.createdAt ?? (now || "2000-01-01T00:00:00Z"), [history, form.id, now]);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 7000);
    return () => clearTimeout(t);
  }, [msg]);

  const setR = (k: keyof GuideParty, v: string) => setForm((f) => ({ ...f, recipient: { ...f.recipient, [k]: v } }));
  const setS = (k: keyof GuideParty, v: string) => setForm((f) => ({ ...f, sender: { ...f.sender, [k]: v } }));
  const setP = (k: keyof GuidePackage, v: string) => setForm((f) => ({ ...f, pkg: { ...f.pkg, [k]: v } }));
  const set = <K extends keyof GuideForm>(k: K, v: GuideForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const vol = volKg(form.pkg), real = +form.pkg.peso || 0;

  function reset(next?: GuideForm) {
    setForm(next ?? newForm(form.sender));
    setDraftTrk(next?.tracking ?? makeTracking());
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function save() {
    const err = validateGuide(form);
    if (err) { setMsg({ text: err, bad: true }); return; }
    start(async () => {
      const res = await saveGuideAction({ ...form, tracking: form.tracking ?? draftTrk });
      if (!res.ok) { setMsg({ text: res.error, bad: true }); return; }
      setForm((f) => ({ ...f, id: res.id, tracking: res.tracking }));
      setDraftTrk(res.tracking);
      setMsg({ text: `Guía ${res.tracking} ${editing ? "actualizada" : "guardada"}. Descarga el PDF para imprimirla.` });
      router.refresh();
    });
  }

  async function pdf(g: GuideForm, trk: string, when: string) {
    const err = validateGuide(g);
    if (err) { setMsg({ text: `Completa la guía antes de descargarla: ${err}`, bad: true }); return; }
    try { await downloadGuidePdf(g, trk, when); } catch { setMsg({ text: "No se pudo generar el PDF. Intenta de nuevo.", bad: true }); }
  }

  function print(g: GuideForm, trk: string, when: string) {
    const err = validateGuide(g);
    if (err) { setMsg({ text: `Completa la guía antes de imprimir: ${err}`, bad: true }); return; }
    setPrintJob({ id: Date.now(), g, tracking: trk, createdAt: when });
  }

  // Llegó desde "Imprimir guía" en el detalle del pedido: abre la impresión directamente
  useEffect(() => {
    if (autoPrint && initial?.tracking) print(initial, initial.tracking, createdAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function saveSender() {
    start(async () => {
      const res = await saveSenderAction(form.sender);
      void res; setMsg({ text: "Remitente guardado. Se usará en todas las guías nuevas." });
      if (res.ok) setSenderOpen(false);
    });
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { Todas: history.length };
    GUIDE_STATUSES.forEach((s) => (c[s] = history.filter((h) => h.status === s).length));
    return c;
  }, [history]);

  const rows = history.filter((h) => {
    const d = h.form.recipient;
    const hay = [h.tracking, h.orderRef, d.nombre, d.ciudad, d.tel].join(" ").toLowerCase();
    return (filter === "Todas" || h.status === filter) && (!q.trim() || hay.includes(q.trim().toLowerCase()));
  });

  function exportCsv() {
    if (!history.length) { setMsg({ text: "No hay guías para exportar.", bad: true }); return; }
    const cols = ["Guía", "Fecha", "Estado", "Pedido", "Transportadora", "Servicio", "Destinatario", "Documento", "Teléfono", "Correo", "Dirección", "Barrio", "Ciudad", "Departamento", "País", "Código postal", "Peso kg", "Largo", "Ancho", "Alto", "Piezas", "Contenido", "Valor declarado", "Moneda", "Pago", "Valor a cobrar", "Observaciones"];
    const qt = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = history.map((h) => {
      const g = h.form, d = g.recipient, p = g.pkg;
      return [h.tracking, fdate(h.createdAt), h.status, h.orderRef, g.carrier, g.service, d.nombre, d.doc, d.tel, d.email, d.dir, d.barrio, d.ciudad, d.depto, d.pais, d.cp, p.peso, p.largo, p.ancho, p.alto, p.piezas, p.contenido, p.valor, p.moneda, g.payment, g.codAmount, g.notes].map(qt).join(";");
    });
    const blob = new Blob(["﻿" + [cols.map(qt).join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `guias-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const input = "input mt-1 block py-2";
  const lab = "block text-xs font-semibold text-gray-600";
  const req = <span className="text-doshi-600">*</span>;
  const missingWeight = editing && !(+form.pkg.peso > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-doshi-950">Guías de envío</h1>
        <p className="text-sm text-gray-500">Se crean solas al pasar un pedido a “Alistando”. También puedes crearlas a mano. Imprímelas en PDF de 10 × 15 cm.</p>
      </div>

      {msg && <p className={`rounded-xl px-4 py-2 text-sm font-semibold ${msg.bad ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`} role="status">{msg.text}</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4">
          {(form.orderRef || editing) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-doshi-50 px-4 py-3 text-sm">
              <span>
                {editing ? <>Editando la guía <b className="font-mono">{form.tracking}</b></> : "Guía nueva"}
                {form.orderRef && <> · Pedido <Link href={`/admin/pedidos/${form.orderId}`} className="font-bold text-doshi-700 hover:underline">{form.orderRef}</Link></>}
              </span>
              <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => reset()}>Nueva guía en blanco</button>
            </div>
          )}
          {missingWeight && <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800">Esta guía se creó automáticamente: completa el peso y las medidas del paquete antes de imprimirla.</p>}

          <fieldset className="card grid gap-3 p-4">
            <legend className="px-1 text-xs font-black uppercase tracking-wider text-doshi-700">Remitente</legend>
            <button type="button" onClick={() => setSenderOpen((o) => !o)} className="flex items-center justify-between text-left text-sm font-semibold">
              <span>{[form.sender.nombre, form.sender.ciudad].filter(Boolean).join(" · ") || "En blanco (para llenar a mano)"}</span>
              <span className="text-xs text-doshi-600">{senderOpen ? "Cerrar" : "Editar"}</span>
            </button>
            {senderOpen && <p className="text-xs text-gray-500">Todos los datos del remitente son opcionales. Lo que dejes vacío sale como línea en blanco en la guía para escribirlo a mano.</p>}
            {senderOpen && (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
                <label className={`${lab} col-span-2 md:col-span-3`}>Nombre o tienda<input className={input} value={form.sender.nombre} onChange={(e) => setS("nombre", e.target.value)} /></label>
                <label className={`${lab} col-span-2 md:col-span-3`}>NIT / C.C.<input className={input} value={form.sender.doc} onChange={(e) => setS("doc", e.target.value)} /></label>
                <label className={`${lab} col-span-2`}>Teléfono<input className={input} value={form.sender.tel} onChange={(e) => setS("tel", e.target.value)} inputMode="tel" /></label>
                <label className={`${lab} col-span-2 md:col-span-4`}>Dirección<input className={input} value={form.sender.dir} onChange={(e) => setS("dir", e.target.value)} /></label>
                <label className={`${lab} col-span-1 md:col-span-2`}>Ciudad<input className={input} value={form.sender.ciudad} onChange={(e) => setS("ciudad", e.target.value)} /></label>
                <label className={`${lab} col-span-1 md:col-span-2`}>Departamento<input className={input} value={form.sender.depto} onChange={(e) => setS("depto", e.target.value)} list="deptos" /></label>
                <label className={`${lab} col-span-1`}>País<input className={input} value={form.sender.pais} onChange={(e) => setS("pais", e.target.value)} /></label>
                <label className={`${lab} col-span-1`}>C. postal<input className={input} value={form.sender.cp} onChange={(e) => setS("cp", e.target.value)} inputMode="numeric" /></label>
                <div className="col-span-2 md:col-span-6"><button type="button" className="btn-secondary px-3 py-1.5 text-xs" disabled={pending} onClick={saveSender}>Guardar como remitente fijo</button></div>
              </div>
            )}
          </fieldset>

          <fieldset className="card grid grid-cols-2 gap-3 p-4 md:grid-cols-6">
            <legend className="px-1 text-xs font-black uppercase tracking-wider text-doshi-700">Destinatario</legend>
            <label className={`${lab} col-span-2 md:col-span-4`}>Nombre completo {req}<input className={input} value={form.recipient.nombre} onChange={(e) => setR("nombre", e.target.value)} /></label>
            <label className={`${lab} col-span-2`}>C.C. / documento<input className={input} value={form.recipient.doc} onChange={(e) => setR("doc", e.target.value)} /></label>
            <label className={`${lab} col-span-2 md:col-span-3`}>Teléfono / celular {req}<input className={input} value={form.recipient.tel} onChange={(e) => setR("tel", e.target.value)} inputMode="tel" /></label>
            <label className={`${lab} col-span-2 md:col-span-3`}>Correo<input className={input} type="email" value={form.recipient.email ?? ""} onChange={(e) => setR("email", e.target.value)} /></label>
            <label className={`${lab} col-span-2 md:col-span-6`}>Dirección {req}<input className={input} value={form.recipient.dir} onChange={(e) => setR("dir", e.target.value)} placeholder="Calle 19 # 10-25, apto 301" /></label>
            <label className={`${lab} col-span-2 md:col-span-3`}>Barrio / referencia<input className={input} value={form.recipient.barrio ?? ""} onChange={(e) => setR("barrio", e.target.value)} /></label>
            <label className={`${lab} col-span-2 md:col-span-3`}>País {req}
              <select className={input} value={form.recipient.pais} onChange={(e) => setR("pais", e.target.value)}>
                {!COUNTRIES.includes(form.recipient.pais) && <option>{form.recipient.pais}</option>}
                {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className={`${lab} col-span-1 md:col-span-2`}>Ciudad {req}<input className={input} value={form.recipient.ciudad} onChange={(e) => setR("ciudad", e.target.value)} /></label>
            <label className={`${lab} col-span-1 md:col-span-2`}>Departamento / estado {req}<input className={input} value={form.recipient.depto} onChange={(e) => setR("depto", e.target.value)} list="deptos" /></label>
            <label className={`${lab} col-span-2`}>Código postal {req}<input className={input} value={form.recipient.cp} onChange={(e) => setR("cp", e.target.value)} inputMode="numeric" />
              {form.recipient.pais === "Colombia" && <span className="mt-0.5 block font-normal text-gray-400">Colombia: 6 dígitos</span>}
            </label>
          </fieldset>

          <fieldset className="card grid grid-cols-2 gap-3 p-4 md:grid-cols-6">
            <legend className="px-1 text-xs font-black uppercase tracking-wider text-doshi-700">Paquete</legend>
            <label className={`${lab} col-span-2`}>Peso real (kg) {req}<input className={input} type="number" min="0.01" step="0.01" value={form.pkg.peso} onChange={(e) => setP("peso", e.target.value)} /></label>
            <label className={lab}>Largo (cm)<input className={input} type="number" min="0" step="0.5" value={form.pkg.largo} onChange={(e) => setP("largo", e.target.value)} /></label>
            <label className={lab}>Ancho (cm)<input className={input} type="number" min="0" step="0.5" value={form.pkg.ancho} onChange={(e) => setP("ancho", e.target.value)} /></label>
            <label className={lab}>Alto (cm)<input className={input} type="number" min="0" step="0.5" value={form.pkg.alto} onChange={(e) => setP("alto", e.target.value)} /></label>
            <label className={lab}>Piezas<input className={input} type="number" min="1" step="1" value={form.pkg.piezas} onChange={(e) => setP("piezas", e.target.value)} /></label>
            <p className="col-span-2 text-xs text-gray-500 md:col-span-6">
              {vol ? <>Peso volumétrico (L×A×H ÷ 5000): <b className="text-gray-800">{vol.toFixed(2)} kg</b> · Se cobra el mayor: <b className="text-gray-800">{Math.max(real, vol).toFixed(2)} kg</b></> : "Agrega las medidas para calcular el peso volumétrico."}
            </p>
            <label className={`${lab} col-span-2 md:col-span-6`}>Contenido {req}<input className={input} value={form.pkg.contenido} onChange={(e) => setP("contenido", e.target.value)} placeholder="Mugs 2, Stickers 5" /></label>
            <label className={`${lab} col-span-1 md:col-span-3`}>Valor declarado {req}<input className={input} type="number" min="0" step="100" value={form.pkg.valor} onChange={(e) => setP("valor", e.target.value)} /></label>
            <label className={`${lab} col-span-1 md:col-span-3`}>Moneda
              <select className={input} value={form.pkg.moneda} onChange={(e) => setP("moneda", e.target.value)}>
                {CURRENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </fieldset>

          <fieldset className="card grid grid-cols-2 gap-3 p-4 md:grid-cols-6">
            <legend className="px-1 text-xs font-black uppercase tracking-wider text-doshi-700">Envío y pago</legend>
            <label className={`${lab} col-span-1 md:col-span-3`}>Transportadora
              <select className={input} value={form.carrier} onChange={(e) => set("carrier", e.target.value)}>
                {!CARRIERS.includes(form.carrier) && <option>{form.carrier}</option>}
                {CARRIERS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className={`${lab} col-span-1 md:col-span-3`}>Servicio
              <select className={input} value={form.service} onChange={(e) => set("service", e.target.value)}>
                {SERVICES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className={`${lab} col-span-1 md:col-span-3`}>Forma de pago
              <select className={input} value={form.payment} onChange={(e) => set("payment", e.target.value as GuideForm["payment"])}>
                <option value="contado">Pagado (contado)</option>
                <option value="contraentrega">Contraentrega (cobrar al recibir)</option>
              </select>
            </label>
            {form.payment === "contraentrega" && (
              <label className={`${lab} col-span-1 md:col-span-3`}>Valor a cobrar {req}<input className={input} type="number" min="0" step="100" value={form.codAmount} onChange={(e) => set("codAmount", e.target.value)} /></label>
            )}
            <label className={`${lab} col-span-2 md:col-span-6`}>Observaciones<textarea className={input} rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Frágil, llamar antes de entregar…" /></label>
          </fieldset>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={pending} onClick={save}>{pending ? <><Spinner />Guardando…</> : editing ? "Guardar cambios" : "Guardar guía"}</button>
            <button type="button" className="btn-secondary" onClick={() => print(form, form.tracking ?? draftTrk, createdAt)}>🖨️ Imprimir guía</button>
            <button type="button" className="btn-secondary" onClick={() => pdf(form, form.tracking ?? draftTrk, createdAt)}>Descargar PDF</button>
            <button type="button" className="btn-ghost" onClick={() => reset()}>Limpiar formulario</button>
          </div>
          <label className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="font-semibold">Papel de impresión:</span>
            <select className="min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" value={paper}
              onChange={(e) => { const v = e.target.value as PaperSize; setPaper(v); savePaper(v); }}>
              {(Object.keys(PAPER_SIZES) as PaperSize[]).map((k) => <option key={k} value={k}>{PAPER_SIZES[k].label}</option>)}
            </select>
            <span className="text-xs text-slate-400">Se recuerda en este equipo.</span>
          </label>
        </div>

        <aside className="space-y-2 xl:sticky xl:top-8">
          <h2 className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-doshi-700">
            Vista de la guía <span className="font-mono font-medium normal-case tracking-normal text-gray-500">{form.tracking ?? draftTrk}</span>
          </h2>
          <ShippingLabel g={form} tracking={form.tracking ?? (draftTrk || "PK000000000000")} createdAt={createdAt} />
          <p className="text-xs text-gray-500">{editing ? "Guía guardada. Los cambios se ven aquí antes de guardarlos." : "Así se verá impresa. Se actualiza mientras escribes; el número se confirma al guardar."}</p>
        </aside>
      </div>

      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black">Historial de guías</h2>
          <div className="flex flex-wrap gap-2">
            <input className="input w-full py-1.5 sm:w-60" type="search" placeholder="Buscar por guía, pedido, nombre o ciudad" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar guías" />
            <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={exportCsv}>Exportar CSV</button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["Todas", ...GUIDE_STATUSES].map((s) => (
            <button key={s} type="button" onClick={() => setFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-bold ${filter === s ? "bg-doshi-700 text-white" : "bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-doshi-50"}`}>
              {s} · {counts[s] ?? 0}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] [&_td]:px-3 [&_th]:px-3">
            <thead className="bg-gray-50"><tr><th className="th">Guía</th><th className="th">Fecha</th><th className="th">Pedido</th><th className="th">Destinatario</th><th className="th">Destino</th><th className="th">Transportadora</th><th className="th">Pago</th><th className="th">Estado</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((h) => {
                const d = h.form.recipient, sel = h.id === form.id;
                const incomplete = !(+h.form.pkg.peso > 0);
                return (
                  <tr key={h.id} className={sel ? "bg-doshi-50" : ""}>
                    <td className="td font-mono text-xs">{h.tracking}{incomplete && <span className="badge ml-1 bg-amber-100 font-sans text-amber-800">Falta peso</span>}</td>
                    <td className="td text-xs text-gray-500">{fdate(h.createdAt)}</td>
                    <td className="td whitespace-nowrap text-xs">{h.orderRef ? <Link href={`/admin/pedidos/${h.orderId}`} className="font-bold text-doshi-700 hover:underline">{h.orderRef}</Link> : <span className="text-gray-400">Manual</span>}</td>
                    <td className="td">{d.nombre}<div className="text-xs text-gray-500">{d.tel}</div></td>
                    <td className="td">{d.ciudad}<div className="text-xs text-gray-500">{d.depto} · {d.pais}</div></td>
                    <td className="td">{h.form.carrier}<div className="text-xs text-gray-500">{h.form.service}</div></td>
                    <td className="td text-xs">{h.form.payment === "contraentrega" ? <>Contraentrega<div className="text-gray-500">{money(h.form.codAmount, h.form.pkg.moneda)}</div></> : "Pagado"}</td>
                    <td className="td">
                      <select aria-label={`Estado de ${h.tracking}`} value={h.status} disabled={pending}
                        onChange={(e) => { const v = e.target.value; start(async () => { await setGuideStatusAction(h.id, v); router.refresh(); }); }}
                        className={`rounded-full border bg-white px-2 py-1 text-xs font-bold ${STATUS_STYLE[h.status] ?? ""}`}>
                        {GUIDE_STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="td">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <button type="button" className={`${ACT} border-doshi-600 bg-doshi-600 text-white hover:bg-doshi-700`} title="Abrir la impresión de la guía" onClick={() => print(h.form, h.tracking, h.createdAt)}><PrinterIcon className={ICO} /> Imprimir</button>
                        <button type="button" className={`${ACT} ${SQ} ${ACT2}`} title="Descargar PDF" onClick={() => pdf(h.form, h.tracking, h.createdAt)}><DownloadIcon className={ICO} /><span className="sr-only">Descargar PDF</span></button>
                        <button type="button" className={`${ACT} ${SQ} ${ACT2}`} title="Editar" onClick={() => reset(h.form)}><PencilIcon className={ICO} /><span className="sr-only">Editar</span></button>
                        <button type="button" className={`${ACT} ${SQ} ${ACT2}`} title="Repetir envío (copia los datos en una guía nueva)"
                          onClick={() => { reset({ ...h.form, id: undefined, tracking: undefined, orderId: null, orderRef: null }); setMsg({ text: "Datos copiados en una guía nueva. Revisa y guarda." }); }}><CopyIcon className={ICO} /><span className="sr-only">Repetir envío</span></button>
                        <button type="button" className={`${ACT} ${SQ} border-red-200 bg-white text-red-600 hover:border-red-300 hover:bg-red-50 dark:border-red-900 dark:bg-transparent dark:text-red-400 dark:hover:bg-red-950`} title="Eliminar guía" aria-label={`Eliminar ${h.tracking}`}
                          onClick={() => {
                            if (!confirm(`¿Eliminar la guía ${h.tracking} de ${d.nombre}? No se puede deshacer.`)) return;
                            start(async () => { await deleteGuideAction(h.id); if (form.id === h.id) reset(); setMsg({ text: "Guía eliminada." }); router.refresh(); });
                          }}><TrashIcon className={ICO} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={9} className="td py-10 text-center text-gray-500">{history.length ? "Ninguna guía coincide con la búsqueda." : "Aún no hay guías. Pasa un pedido a “Alistando” o llena el formulario y pulsa Guardar guía."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PrintGuide job={printJob} paper={paper} />
      <datalist id="deptos">{DEPARTAMENTOS.map((d) => <option key={d}>{d}</option>)}</datalist>
    </div>
  );
}
