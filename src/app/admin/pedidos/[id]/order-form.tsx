"use client";
import { useFormState } from "react-dom";
import { updateOrderAction } from "@/app/actions/admin";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { STATUS_LABEL } from "@/lib/utils";

type O = { id: string; status: string; carrier: string | null; trackingNumber: string | null; adminNotes: string | null };

export function OrderUpdateForm({ o }: { o: O }) {
  const [state, action] = useFormState(updateOrderAction, undefined);
  return (
    <form action={action} className="card space-y-4 p-5 lg:sticky lg:top-8">
      <h2 className="text-lg font-black">Gestionar pedido</h2>
      <input type="hidden" name="id" value={o.id} />
      <div><label className="label">Estado</label>
        <select name="status" defaultValue={o.status} className="input">
          {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div><label className="label">Transportadora</label><input name="carrier" defaultValue={o.carrier ?? ""} list="carriers" className="input" placeholder="Servientrega, Interrapidísimo…" />
        <datalist id="carriers"><option value="Servientrega" /><option value="Interrapidísimo" /><option value="Coordinadora" /><option value="Envía" /><option value="TCC" /><option value="472" /><option value="DHL" /></datalist>
      </div>
      <div><label className="label">Número de guía</label><input name="trackingNumber" defaultValue={o.trackingNumber ?? ""} className="input" /></div>
      <div><label className="label">Notas internas</label><textarea name="adminNotes" rows={3} defaultValue={o.adminNotes ?? ""} className="input" /></div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Guardando…">Guardar</SubmitButton>
      <p className="text-xs text-gray-500">El cliente ve el estado, la transportadora y la guía en “Mi cuenta”.</p>
    </form>
  );
}

export function PrintButton() {
  return <button onClick={() => window.print()} className="btn-secondary">🖨️ Imprimir orden de alistamiento</button>;
}
