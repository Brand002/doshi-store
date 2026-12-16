"use client";
import { useState, useTransition } from "react";
import { useFormState } from "react-dom";
import { saveEcSettingsAction, testEcAction, type EcState } from "@/app/actions/envioclick";
import { saveSenderAction } from "@/app/actions/shipments";
import { SubmitButton, FormMessage, Spinner } from "@/components/forms/submit-button";
import { daneCode, daneData, matchDepartment } from "@/lib/dane";
import { formatCOP } from "@/lib/utils";
import type { EnvioclickSettings } from "@/lib/envioclick";
import type { GuideParty } from "@/db/schema";

export function EcTest() {
  const [state, setState] = useState<EcState>();
  const [pending, start] = useTransition();
  return (
    <div className="mt-3 space-y-3 border-t pt-4">
      <button type="button" className="btn-secondary" disabled={pending} onClick={() => start(async () => setState(await testEcAction()))}>
        {pending ? <><Spinner />Consultando…</> : "🔌 Probar conexión (cotizar Girardot → Bogotá)"}
      </button>
      <FormMessage state={state} />
      {state?.rates && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase text-gray-500"><th className="py-1">Transportadora</th><th>Servicio</th><th className="text-right">Te cuesta</th><th className="text-right">Cliente paga</th><th className="text-right">Días</th></tr></thead>
            <tbody className="divide-y">{state.rates.map((r, i) => (
              <tr key={i}><td className="py-1.5 font-semibold">{r.carrier}</td><td>{r.product}</td><td className="text-right">{formatCOP(r.cost)}</td><td className="text-right font-bold">{formatCOP(r.price)}</td><td className="text-right">{r.days}</td></tr>
            ))}</tbody>
          </table>
          <p className="mt-1 text-xs text-gray-500">Paquete típico de los ajustes de abajo, valor declarado $50.000. “Te cuesta” incluye el seguro; “Cliente paga” es lo que verá en el checkout (con empaque si está activado y redondeado).</p>
        </div>
      )}
    </div>
  );
}

const Check = ({ name, defaultChecked, title, desc }: { name: string; defaultChecked: boolean; title: string; desc: string }) => (
  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm">
    <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-4 w-4 accent-doshi-600" />
    <span><b>{title}</b><span className="block text-xs text-gray-500">{desc}</span></span>
  </label>
);

export function EcSettingsForm({ s, carriers, sender, packagingCost, cats }: { s: EnvioclickSettings; carriers: string[]; sender: GuideParty; packagingCost: number; cats: { id: string; name: string }[] }) {
  const [state, action] = useFormState(saveEcSettingsAction, undefined);
  const [pack, setPack] = useState(s.chargePackaging);
  return (
    <>
      <SenderForm sender={sender} />
      <form action={action} className="card space-y-5 p-5">
        <h2 className="text-lg font-black text-doshi-950">⚙️ Ajustes</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Check name="enabled" defaultChecked={s.enabled} title="Cotizar el envío con Envíoclick" desc="El cliente ve el valor real según su ciudad. Apagado: tarifa fija." />
          <Check name="sandbox" defaultChecked={s.sandbox} title="Modo pruebas (sandbox)" desc="Las guías son de prueba: no gastan saldo ni las recogen. Apágalo para despachar de verdad." />
          <Check name="requestPickup" defaultChecked={s.requestPickup} title="Pedir recolección" desc="La transportadora pasa por el paquete a la dirección del remitente." />
          <Check name="autoGuide" defaultChecked={s.autoGuide} title="Guía automática al pasar a “Alistando”" desc="Se genera con el paquete típico. Si lo dejas apagado, la generas con un botón en el pedido." />
        </div>
        <div>
          <p className="label">Paquete típico <span className="font-normal text-gray-500">(medidas de la caja; el peso se calcula con los productos del pedido)</span></p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><label className="text-xs text-gray-500">Peso (kg)</label><input name="weight" type="number" step="any" min="0.1" defaultValue={s.weight} className="input" /></div>
            <div><label className="text-xs text-gray-500">Largo (cm)</label><input name="length" type="number" min="1" defaultValue={s.length} className="input" /></div>
            <div><label className="text-xs text-gray-500">Ancho (cm)</label><input name="width" type="number" min="1" defaultValue={s.width} className="input" /></div>
            <div><label className="text-xs text-gray-500">Alto (cm)</label><input name="height" type="number" min="1" defaultValue={s.height} className="input" /></div>
          </div>
        </div>
        <div>
          <p className="label">Empaque por categoría <span className="font-normal text-gray-500">(cm · vacío = paquete típico)</span></p>
          <p className="mb-2 text-xs text-gray-500">Ej.: Posters en sobre rígido 61 × 50 × 2. Si un pedido mezcla categorías, se cotiza con el empaque más grande; lo demás va adentro, salvo lo que tenga <b>“Encima”</b>: esos cm se suman al alto por cada unidad (ej. Camisetas 2 → camiseta doblada sobre el sobre del póster y todo en vinipel). <b>Peso (g)</b>: peso por unidad para los productos de la categoría sin peso propio. El cliente ve el envío con estas medidas.</p>
          <div className="mb-1 hidden grid-cols-[minmax(0,1fr)_repeat(5,80px)] gap-2 px-3 text-[11px] font-semibold text-gray-500 sm:grid"><span>Categoría</span><span>Largo</span><span>Ancho</span><span>Alto</span><span>Encima</span><span>Peso (g)</span></div>
          <div className="divide-y rounded-xl border border-gray-200">
            {cats.map((c) => {
              const p = s.catPkgs?.[c.id];
              return (
                <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_repeat(5,48px)] items-center gap-1 px-3 py-1.5 sm:grid-cols-[minmax(0,1fr)_repeat(5,80px)] sm:gap-2">
                  <span className="truncate text-sm font-semibold">{c.name}</span>
                  {(["l", "w", "h"] as const).map((k, i) => (
                    <input key={k} name={`pkg_${c.id}_${k}`} type="number" min="1" max="300" step="any" aria-label={`${c.name} · ${["largo", "ancho", "alto"][i]} (cm)`}
                      placeholder={["Largo", "Ancho", "Alto"][i]} defaultValue={p ? [p.length, p.width, p.height][i] ?? "" : ""} className="input px-2 py-1 text-sm" />
                  ))}
                  <input name={`pkg_${c.id}_s`} type="number" min="0" max="50" step="any" aria-label={`${c.name} · encima (cm por unidad)`} title="cm que suma cada unidad si va encima del empaque más grande"
                    placeholder="Encima" defaultValue={p?.stack ?? ""} className="input px-2 py-1 text-sm" />
                  <input name={`pkg_${c.id}_g`} type="number" min="1" max="50000" step="1" aria-label={`${c.name} · peso por defecto (g)`} title="Peso por unidad (con su empaque) para los productos de esta categoría que no tienen peso propio"
                    placeholder="Peso" defaultValue={p?.weight ?? ""} className="input px-2 py-1 text-sm" />
                </div>
              );
            })}
          </div>
        </div>
        <div>
          <p className="label">Peso del pedido</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="text-xs text-gray-500">Producto sin peso registrado (g por unidad)</label><input name="unitWeight" type="number" min="1" step="1" defaultValue={s.unitWeight} className="input" /></div>
            <div><label className="text-xs text-gray-500">Empaque que se suma a cada pedido (g)</label><input name="packWeight" type="number" min="0" step="1" defaultValue={s.packWeight} className="input" /></div>
          </div>
          <p className="mt-1 text-xs text-gray-500">El envío se cotiza con la suma de los pesos de los productos (Productos → Peso) + el empaque. Si un pedido pasa de 1 kg, el cliente ve un aviso en el checkout. El “Peso” del paquete típico solo se usa en la prueba de conexión.</p>
        </div>
        <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${pack ? "border-doshi-600 bg-doshi-50" : "border-gray-200"}`}>
          <input type="checkbox" name="chargePackaging" checked={pack} onChange={(e) => setPack(e.target.checked)} className="mt-0.5 h-4 w-4 accent-doshi-600" />
          <span><b>Cobrar el empaque dentro del envío</b>
            <span className="block text-xs text-gray-500">{pack
              ? "Activado: el cliente ve un solo valor de envío (guía + empaque). Ej.: guía $11.474 + empaque $1.500 → Envío $13.000."
              : "Apagado: el cliente paga solo la guía y el empaque lo asumes tú."}</span></span>
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">Elegir tarifa</label>
            <select name="choose" defaultValue={s.choose} className="input"><option value="cheapest">La más barata</option><option value="fastest">La más rápida</option></select></div>
          <div><label className="label">Costo del empaque ($)</label><input name="packagingCost" type="number" min="0" step="1" defaultValue={packagingCost} className="input" /><p className="mt-1 text-xs text-gray-500">Caja, cinta, bolsa… por pedido. También se usa en Finanzas.</p></div>
          <div><label className="label">Redondear a ($)</label><input name="roundTo" type="number" min="1" step="1" defaultValue={s.roundTo} className="input" /></div>
        </div>
        <div>
          <p className="label">Transportadoras permitidas <span className="font-normal text-gray-500">(ninguna marcada = todas)</span></p>
          <div className="flex flex-wrap gap-2">
            {carriers.map((c) => (
              <label key={c} className="flex cursor-pointer items-center gap-2 rounded-full border border-gray-200 px-3 py-1.5 text-sm">
                <input type="checkbox" name="carriers" value={c} defaultChecked={s.carriers.includes(c)} className="accent-doshi-600" />{c}
              </label>
            ))}
          </div>
        </div>
        <FormMessage state={state} />
        <SubmitButton className="btn-primary" pendingText="Guardando…">Guardar ajustes</SubmitButton>
      </form>
    </>
  );
}

function SenderForm({ sender }: { sender: GuideParty }) {
  const [v, setV] = useState<GuideParty>({ ...sender, depto: matchDepartment(sender.depto) ?? sender.depto });
  const [msg, setMsg] = useState<EcState>();
  const [pending, start] = useTransition();
  const set = (k: keyof GuideParty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((p) => ({ ...p, [k]: e.target.value }));
  const cities = daneData().get(v.depto) ?? [];
  const okCity = Boolean(daneCode(v.ciudad, v.depto));
  return (
    <form className="card space-y-4 p-5" onSubmit={(e) => {
      e.preventDefault();
      if (!okCity) { setMsg({ error: "Elige la ciudad de la lista" }); return; }
      start(async () => { await saveSenderAction(v); setMsg({ ok: "Remitente guardado ✔" }); });
    }}>
      <div>
        <h2 className="text-lg font-black text-doshi-950">🏠 Remitente (dónde recogen los paquetes)</h2>
        <p className="text-sm text-gray-500">Sale en todas las guías. Usa un teléfono y correo donde te pueda contactar la transportadora.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">Nombre de quien envía</label><input required value={v.nombre} onChange={set("nombre")} className="input" maxLength={80} /></div>
        <div><label className="label">Cédula</label><input value={v.doc} onChange={set("doc")} className="input" maxLength={20} /></div>
        <div><label className="label">Celular</label><input required value={v.tel} onChange={set("tel")} className="input" maxLength={20} placeholder="3001234567" /></div>
        <div><label className="label">Correo</label><input required type="email" value={v.email ?? ""} onChange={set("email")} className="input" maxLength={120} /></div>
        <div className="sm:col-span-2"><label className="label">Dirección de recogida</label><input required value={v.dir} onChange={set("dir")} className="input" maxLength={150} placeholder="Calle 10 # 5-20" /></div>
        <div><label className="label">Barrio</label><input value={v.barrio ?? ""} onChange={set("barrio")} className="input" maxLength={60} /></div>
        <div><label className="label">Departamento</label>
          <select required value={daneData().has(v.depto) ? v.depto : ""} onChange={(e) => setV((p) => ({ ...p, depto: e.target.value, ciudad: "" }))} className="input">
            <option value="" disabled>Elige</option>{[...daneData().keys()].map((d) => <option key={d}>{d}</option>)}
          </select></div>
        <div><label className="label">Ciudad</label>
          <input required value={v.ciudad} onChange={set("ciudad")} list="sender-cities" className="input" autoComplete="off" />
          <datalist id="sender-cities">{cities.map((c) => <option key={c.code} value={c.name} />)}</datalist></div>
      </div>
      <FormMessage state={msg} />
      <button className="btn-primary" disabled={pending}>{pending ? <><Spinner />Guardando…</> : "Guardar remitente"}</button>
    </form>
  );
}
