"use client";
import { encodeFormFiles } from "@/lib/upload-client";
import { useState } from "react";
import { useFormState } from "react-dom";
import { saveTransferSettingsAction } from "@/app/actions/transfer";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import type { PaymentMode, TransferSettings } from "@/lib/transfer";

const MODES: { id: PaymentMode; t: string; d: string }[] = [
  { id: "transfer", t: "Solo transferencia (QR / llave)", d: "Sin comisión. El cliente envía el comprobante y tú apruebas el pago." },
  { id: "both", t: "Transferencia + Wompi de respaldo", d: "El QR aparece primero; abajo, la opción de pagar con tarjeta o PSE por Wompi." },
  { id: "wompi", t: "Solo Wompi", d: "Como antes: PSE, tarjetas y Nequi con confirmación automática (con comisión)." },
];

export function TransferForm({ s, qrVersion }: { s: TransferSettings & { hasQr: boolean }; qrVersion: string }) {
  const [state, action] = useFormState(saveTransferSettingsAction, undefined);
  const [mode, setMode] = useState<PaymentMode>(s.mode);
  const [preview, setPreview] = useState<string | null>(null);
  return (
    <form action={async (fd) => action(await encodeFormFiles(fd, () => ({ maxSide: 1400, quality: 0.92 })))} /* QR nítido */ className="card space-y-5 p-5">
      <div>
        <h2 className="text-lg font-black text-doshi-950">🏦 Cómo pagan los clientes</h2>
        <p className="text-sm text-gray-500">Con transferencia el dinero llega directo a tu cuenta, sin comisión de pasarela.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {MODES.map((m) => (
          <label key={m.id} className={`cursor-pointer rounded-xl border p-3 text-sm ${mode === m.id ? "border-doshi-600 bg-doshi-50" : "border-gray-200"}`}>
            <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} className="mr-2 accent-doshi-600" />
            <b>{m.t}</b><p className="mt-1 text-xs text-gray-500">{m.d}</p>
          </label>
        ))}
      </div>
      {mode !== "wompi" && (
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_220px]">
          <div className="space-y-3">
            <div className="grid gap-3 xl:grid-cols-[160px_minmax(0,1fr)] [&>*]:min-w-0">
              <div><label className="label">Tipo</label>
                <select name="keyLabel" defaultValue={s.keyLabel} className="input">
                  {["Llave Bre-B", "Nequi", "Daviplata", "Cuenta Bancolombia", "Cuenta de ahorros"].map((k) => <option key={k}>{k}</option>)}
                </select></div>
              <div><label className="label">Llave o número</label><input name="key" defaultValue={s.key} maxLength={80} className="input" placeholder="Ej: @doshistore o 3001234567" /></div>
            </div>
            <div className="grid gap-3 xl:grid-cols-2 [&>*]:min-w-0">
              <div><label className="label">Titular</label><input name="holder" defaultValue={s.holder} maxLength={80} className="input" placeholder="Nombre que ve el cliente al transferir" /></div>
              <div><label className="label">Banco / billetera</label><input name="bank" defaultValue={s.bank} maxLength={60} className="input" placeholder="Ej: Nequi" /></div>
            </div>
            <div><label className="label">Instrucciones extra (opcional)</label><textarea name="instructions" defaultValue={s.instructions} maxLength={500} rows={2} className="input" placeholder="Ej: Si pagas después de las 6 p. m. lo verificamos al día siguiente." /></div>
          </div>
          <div className="space-y-2">
            <label className="label">Código QR</label>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {(preview || s.hasQr) ? <img src={preview ?? `/api/transfer-qr?v=${qrVersion}`} alt="QR" className="aspect-square w-full rounded-xl border bg-white object-contain p-1" />
              : <div className="grid aspect-square w-full place-items-center rounded-xl border border-dashed text-center text-xs text-gray-400">Sin QR<br />(sube la imagen de tu QR Bre-B o Nequi)</div>}
            <input name="qr" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-xs"
              onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} />
            {s.hasQr && <label className="flex items-center gap-2 text-xs text-red-600"><input type="checkbox" name="removeQr" /> Quitar el QR</label>}
          </div>
        </div>
      )}
      <FormMessage state={state} />
      <SubmitButton className="btn-primary" pendingText="Guardando…">Guardar</SubmitButton>
    </form>
  );
}
