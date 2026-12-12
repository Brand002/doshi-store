"use client";
import { fileToField } from "@/lib/upload-client";
import { compressImage } from "@/lib/image-compress";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/forms/submit-button";

export function ProofUpload({ orderId }: { orderId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  async function send(file: File) {
    if (file.type === "application/pdf" && file.size > 10 * 1024 * 1024) { setMsg({ text: "El PDF es muy pesado (máximo 10 MB).", bad: true }); return; } // las fotos se reducen solas
    setBusy(true); setMsg(null);
    const fd = new FormData(); fd.append("file", await fileToField(await compressImage(file, { maxSide: 2000, quality: 0.82 }))); // reducida y como texto (evita el 403 de Cloudflare)
    const res = await fetch(`/api/orders/${orderId}/proof`, { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMsg({ text: data.error || "No se pudo enviar el comprobante.", bad: true }); return; }
    setMsg({ text: "¡Listo! Recibimos tu comprobante. Te avisamos por el chat apenas lo verifiquemos." });
    router.refresh();
  }
  return (
    <div className="space-y-2">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) send(f); }} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-primary w-full py-3">
        {busy ? <><Spinner />Enviando…</> : "📎 Subir comprobante"}
      </button>
      {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.bad ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{msg.text}</p>}
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="btn-secondary px-3 py-2 text-xs" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); } catch { /* sin portapapeles */ } }}>
      {ok ? "¡Copiada!" : "Copiar"}
    </button>
  );
}
