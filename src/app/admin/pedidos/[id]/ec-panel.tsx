"use client";
import { useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { useFormState } from "react-dom";
import { cancelEcGuideAction, generateEcGuideAction, quoteEcGuideAction, redoEcGuideAction, trackEcAction, type EcState } from "@/app/actions/envioclick";
import { SubmitButton, FormMessage, Spinner } from "@/components/forms/submit-button";
import { formatCOP } from "@/lib/utils";

type O = {
  id: string; status: string; shippingCost: number;
  shipQuote: { carrier: string; days: number; price: number; pack?: number; weightKg?: number; source: string } | null;
  ecDetail: { flete: number; insurance: number; weight: number; length: number; width: number; height: number } | null;
  ecOrderId: number | null; ecTracker: string | null; ecLabelUrl: string | null; ecCost: number | null; ecStatus: string | null; ecSandbox: boolean | null; carrier: string | null;
};
type Defaults = { weight: number; length: number; width: number; height: number; requestPickup: boolean; pickupDate: string; sandbox: boolean; keySet: boolean; fragile?: boolean };

/** Botón de generar: dice "Cotizando…" o "Generando guía…" según el botón que se pulsó */
function GenButton({ quoting }: { quoting: unknown }) {
  const st = useFormStatus();
  const q = st.pending && st.action === quoting;
  return (
    <button type="submit" disabled={st.pending} className="btn-primary w-full">
      {st.pending ? <><Spinner />{q ? "Cotizando…" : "Generando guía…"}</> : "Generar guía Envíoclick"}
    </button>
  );
}

/** Resultado de "Cotizar": lo que costaría la guía con esas medidas y la diferencia con la actual / lo que pagó el cliente */
function QuoteBox({ q, paid }: { q: NonNullable<EcState>["quote"]; paid: number }) {
  if (!q) return null;
  const vs = q.current ?? paid;
  const d = q.cost - vs;
  return (
    <div className="rounded-xl border border-doshi-100 bg-doshi-50 p-3 text-xs">
      <div className="flex justify-between"><span>{q.carrier} · {q.kg} kg · {q.days} días</span><b className="text-sm">{formatCOP(q.cost)}</b></div>
      <div className={`mt-1 flex justify-between font-semibold ${d > 0 ? "text-red-600" : "text-emerald-700"}`}>
        <span>{q.current != null ? "vs. guía actual" : "vs. lo que pagó el cliente"} ({formatCOP(vs)})</span>
        <span>{d === 0 ? "igual" : d > 0 ? `+${formatCOP(d)}` : `−${formatCOP(-d)}`}</span>
      </div>
    </div>
  );
}

const Dim = ({ name, label, v, step }: { name: string; label: string; v: number; step?: string }) => (
  <div><label className="text-xs text-gray-500">{label}</label><input name={name} type="number" step={step ?? "any"} min={name === "weight" ? "0.1" : "1"} defaultValue={v} className="input py-1.5" /></div>
);

/** Cambiar las medidas de un pedido que ya tiene guía: cotiza y, si quieres, cancela la guía y genera otra */
function Resize({ o, guidePaid }: { o: O; guidePaid: number }) {
  const [q, quote] = useFormState(quoteEcGuideAction, undefined);
  const [r, redo] = useFormState(redoEcGuideAction, undefined);
  const e = o.ecDetail;
  return (
    <details className="rounded-xl border border-gray-200 p-3" open={!!q || !!r}>
      <summary className="cursor-pointer text-sm font-bold">📐 Cambiar medidas del paquete</summary>
      <form action={quote} className="mt-3 space-y-3">
        <input type="hidden" name="orderId" value={o.id} />
        <div className="grid grid-cols-2 gap-2">
          <Dim name="weight" label="Peso (kg)" v={e?.weight ?? 1} />
          <Dim name="length" label="Largo (cm)" v={e?.length ?? 20} />
          <Dim name="width" label="Ancho (cm)" v={e?.width ?? 15} />
          <Dim name="height" label="Alto / grosor (cm)" v={e?.height ?? 10} />
        </div>
        <SubmitButton className="btn-secondary w-full" pendingText="Cotizando…">💲 Cotizar (no gasta saldo)</SubmitButton>
        <QuoteBox q={q?.quote} paid={guidePaid} />
        <FormMessage state={q?.error ? q : undefined} />
        {q?.quote && (
          <>
            <button formAction={redo} className="btn-primary w-full"
              onClick={(ev) => { if (!confirm(`Se cancela la guía actual (Envíoclick devuelve su saldo si aún no la recogen) y se genera otra por ${formatCOP(q.quote!.cost)}. ¿Seguir?`)) ev.preventDefault(); }}>
              Cancelar guía actual y generar nueva
            </button>
            <p className="text-[11px] text-gray-500">Después descarga la etiqueta nueva y bota la anterior.</p>
          </>
        )}
        <FormMessage state={r} />
      </form>
    </details>
  );
}

export function EcPanel({ o, d }: { o: O; d: Defaults }) {
  const [state, action] = useFormState(generateEcGuideAction, undefined);
  const [q0, quote0] = useFormState(quoteEcGuideAction, undefined);
  const [msg, setMsg] = useState<EcState>();
  const [pending, start] = useTransition();
  const paid = ["PAID", "PREPARING", "SHIPPED"].includes(o.status);
  // Lo que el cliente pagó por la guía (sin el empaque, que va aparte en Finanzas)
  const pack = o.shipQuote?.pack ?? 0;
  const guidePaid = Math.max(0, o.shippingCost - pack);
  const diff = o.ecCost != null ? guidePaid - o.ecCost : 0;
  const run = (fn: () => Promise<EcState>) => start(async () => setMsg(await fn()));

  return (
    <section className="card space-y-3 p-5">
      <h2 className="flex items-center gap-2 text-lg font-black">🚚 Envíoclick {o.ecSandbox && <span className="badge bg-sky-100 text-sky-800">prueba</span>}</h2>
      {d.fragile && <p className="rounded-lg bg-orange-50 p-2 text-xs font-semibold text-orange-800">⚠️ Este pedido lleva productos <b>frágiles</b>: empácalos con plástico burbuja o relleno. La guía sale marcada “FRÁGIL”.</p>}
      {o.shipQuote?.source === "envioclick" && (
        <p className="text-xs text-gray-500">En el checkout: {o.shipQuote.carrier} · {o.shipQuote.days} días · el cliente pagó {o.shippingCost === 0 ? "envío gratis" : formatCOP(o.shippingCost)}</p>
      )}
      {!d.keySet ? (
        <p className="text-sm text-gray-500">Configura la API key en <a href="/admin/envios" className="font-bold text-doshi-700">Envíos</a> para generar guías.</p>
      ) : o.ecOrderId ? (
        <>
          <dl className="space-y-1 text-sm">
            <div><dt className="inline text-gray-500">Transportadora: </dt><dd className="inline font-bold">{o.carrier}</dd></div>
            <div><dt className="inline text-gray-500">N.º de guía: </dt><dd className="inline font-mono font-bold">{o.ecTracker ?? "—"}</dd></div>
            <div><dt className="inline text-gray-500">Orden Envíoclick: </dt><dd className="inline font-mono">{o.ecOrderId}</dd></div>
            <div><dt className="inline text-gray-500">Estado: </dt><dd className="inline font-semibold">{o.ecStatus ?? "—"}</dd></div>
          </dl>
          {o.ecCost != null && (
            <div className="rounded-xl bg-gray-50 p-3 text-xs">
              <div className="flex justify-between"><span>Cliente pagó de envío</span><b>{o.shippingCost === 0 ? "Gratis" : formatCOP(o.shippingCost)}</b></div>
              {pack > 0 && <div className="flex justify-between text-gray-500"><span>· de eso, empaque</span><span>{formatCOP(pack)}</span></div>}
              {pack > 0 && <div className="flex justify-between text-gray-500"><span>· de eso, guía</span><span>{formatCOP(guidePaid)}</span></div>}
              <div className="mt-1 flex justify-between border-t pt-1"><span>Guía real</span><b>{formatCOP(o.ecCost)}</b></div>
              {o.ecDetail && <div className="text-gray-500">flete {formatCOP(o.ecDetail.flete)} + seguro {formatCOP(o.ecDetail.insurance)} · {o.ecDetail.weight} kg, {o.ecDetail.length}×{o.ecDetail.width}×{o.ecDetail.height} cm</div>}
              <div className={`mt-1 flex justify-between border-t pt-1 font-bold ${diff >= 0 ? "text-emerald-700" : "text-red-600"}`}><span>{diff >= 0 ? "Sobra" : "Pones tú"}</span><span>{formatCOP(Math.abs(diff))}</span></div>
            </div>
          )}
          <div className="grid gap-2">
            {o.ecLabelUrl && <a href={o.ecLabelUrl} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">🖨️ Descargar etiqueta (PDF)</a>}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-secondary" disabled={pending} onClick={() => run(() => trackEcAction(o.id))}>{pending ? <Spinner /> : "🔄"} Rastreo</button>
              <button type="button" className="btn-ghost text-red-600" disabled={pending}
                onClick={() => { if (confirm("¿Cancelar esta guía? Si aún no la recogen, Envíoclick devuelve el saldo.")) run(() => cancelEcGuideAction(o.id)); }}>Cancelar guía</button>
            </div>
          </div>
          <FormMessage state={msg} />
          <Resize o={o} guidePaid={guidePaid} />
        </>
      ) : !paid ? (
        <p className="text-sm text-gray-500">La guía se genera cuando el pedido esté pagado.</p>
      ) : (
        <form action={action} className="space-y-3">
          <input type="hidden" name="orderId" value={o.id} />
          <p className="text-xs text-gray-500">Revisa el paquete real antes de generar (el costo depende del peso y las medidas; vienen del empaque de la categoría).{o.shipQuote?.weightKg ? <> El peso viene de los productos del pedido ({o.shipQuote.weightKg} kg).</> : null}</p>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="text-xs text-gray-500">Peso (kg)</label><input name="weight" type="number" step="0.1" min="0.1" defaultValue={d.weight} className="input py-1.5" /></div>
            <div><label className="text-xs text-gray-500">Largo (cm)</label><input name="length" type="number" min="1" defaultValue={d.length} className="input py-1.5" /></div>
            <div><label className="text-xs text-gray-500">Ancho (cm)</label><input name="width" type="number" min="1" defaultValue={d.width} className="input py-1.5" /></div>
            <div><label className="text-xs text-gray-500">Alto (cm)</label><input name="height" type="number" min="1" defaultValue={d.height} className="input py-1.5" /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requestPickup" defaultChecked={d.requestPickup} className="h-4 w-4 accent-doshi-600" /> Pedir recolección</label>
          <div><label className="text-xs text-gray-500">Fecha de recolección</label><input name="pickupDate" type="date" defaultValue={d.pickupDate} className="input py-1.5" /></div>
          <p className="text-[11px] text-gray-500">El peso se envía en kilos enteros hacia arriba (ej. 1,1 kg → 2 kg), que es como cobran las transportadoras.</p>
          {d.sandbox && <p className="rounded-lg bg-sky-50 p-2 text-xs text-sky-800">🧪 Modo pruebas: la guía no se cobra ni la recogen.</p>}
          <button formAction={quote0} className="btn-secondary w-full">💲 Cotizar con estas medidas (no gasta saldo)</button>
          <QuoteBox q={q0?.quote} paid={guidePaid} />
          <FormMessage state={q0?.error ? q0 : undefined} />
          <FormMessage state={state} />
          <GenButton quoting={quote0} />
        </form>
      )}
    </section>
  );
}
