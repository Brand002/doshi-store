"use client";
import { Spinner } from "@/components/forms/submit-button";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatCOP } from "@/lib/utils";

type Method = "CARD" | "NEQUI" | "PSE";
type Config = { publicKey: string; api: string; sandbox: boolean; termsUrl: string; personalDataUrl: string; banks: { code: string; name: string }[] };

const METHODS: { id: Method; label: string; icon: string; hint: string }[] = [
  { id: "CARD", label: "Tarjeta", icon: "💳", hint: "Débito o crédito Visa, Mastercard" },
  { id: "PSE", label: "PSE", icon: "🏦", hint: "Desde tu cuenta bancaria" },
  { id: "NEQUI", label: "Nequi", icon: "📱", hint: "Aprueba en tu app" },
];

const onlyDigits = (s: string) => s.replace(/\D/g, "");
function brandOf(n: string) {
  if (/^4/.test(n)) return "VISA";
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(n)) return "MASTERCARD";
  if (/^3[47]/.test(n)) return "AMEX";
  return null;
}
function luhnOk(n: string) {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = +n[n.length - 1 - i];
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return n.length >= 13 && sum % 10 === 0;
}

export function PayForm({ orderId, total, defaultDocType, defaultDoc, defaultPhone, defaultName, pendingTx }: {
  orderId: string; total: number; defaultDocType: string; defaultDoc: string; defaultPhone: string; defaultName: string; pendingTx: string | null;
}) {
  const router = useRouter();
  const [cfg, setCfg] = useState<Config | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [method, setMethod] = useState<Method>("CARD");
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<{ txId: string; text: string } | null>(null);

  // Tarjeta
  const [num, setNum] = useState("");
  const [holder, setHolder] = useState(defaultName.toUpperCase());
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [inst, setInst] = useState(1);
  // Nequi
  const [phone, setPhone] = useState(defaultPhone);
  // PSE
  const [userType, setUserType] = useState<0 | 1>(0);
  const [docType, setDocType] = useState(["CC", "CE", "NIT", "PP", "TI"].includes(defaultDocType) ? defaultDocType : "CC");
  const [doc, setDoc] = useState(defaultDoc);
  const [bank, setBank] = useState("");

  useEffect(() => {
    fetch(`/api/pay/${orderId}`).then(async (r) => {
      const d = await r.json();
      if (!r.ok) setLoadErr(d.error ?? "No se pudo cargar el pago");
      else setCfg(d);
    }).catch(() => setLoadErr("No se pudo conectar. Revisa tu internet."));
  }, [orderId]);

  /* Consulta el estado de la transacción hasta que termine (o hasta que PSE entregue el enlace del banco) */
  const pollRef = useRef(0);
  const poll = useCallback(async (txId: string, kind: Method) => {
    const myRun = ++pollRef.current;
    const started = Date.now();
    while (myRun === pollRef.current && Date.now() - started < 5 * 60_000) {
      const r = await fetch(`/api/pay/tx/${txId}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (r?.status && r.status !== "PENDING") { router.push(`/pedido/resultado?id=${encodeURIComponent(txId)}`); return; }
      if (kind === "PSE" && r?.asyncUrl) { window.location.href = r.asyncUrl; return; }
      await new Promise((res) => setTimeout(res, 2500));
    }
    if (myRun === pollRef.current) router.push(`/pedido/resultado?id=${encodeURIComponent(txId)}`);
  }, [router]);

  useEffect(() => {
    if (pendingTx) { setWaiting({ txId: pendingTx, text: "Tienes un pago en proceso para este pedido. Estamos esperando la confirmación…" }); poll(pendingTx, "CARD"); }
    return () => { pollRef.current++; };
  }, [pendingTx, poll]);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!cfg) return;
    setError(null);
    if (!accept) { setError("Debes aceptar el reglamento y la autorización de datos de Wompi."); return; }
    const payload: Record<string, unknown> = { method, accept: true };

    if (method === "CARD") {
      const n = onlyDigits(num);
      const [mm, yy] = exp.split("/").map((s) => s.trim());
      if (!luhnOk(n)) return setError("Revisa el número de la tarjeta.");
      if (!/^(0[1-9]|1[0-2])$/.test(mm ?? "") || !/^\d{2}$/.test(yy ?? "")) return setError("La fecha de vencimiento debe ser MM/AA.");
      if (!/^\d{3,4}$/.test(cvc)) return setError("El CVC debe tener 3 o 4 dígitos.");
      if (holder.trim().length < 5) return setError("Escribe el nombre como aparece en la tarjeta.");
      setBusy(true);
      // Los datos de la tarjeta van DIRECTO a Wompi desde este navegador (no pasan por la tienda)
      const t = await fetch(`${cfg.api}/tokens/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.publicKey}` },
        body: JSON.stringify({ number: n, cvc, exp_month: mm, exp_year: yy, card_holder: holder.trim() }),
      }).then((r) => r.json()).catch(() => null);
      if (!t?.data?.id) {
        setBusy(false);
        const m = t?.error?.messages ? Object.values(t.error.messages).flat().join(" ") : "No se pudo validar la tarjeta.";
        return setError(`Tarjeta: ${m}`);
      }
      payload.cardToken = t.data.id;
      payload.installments = inst;
    } else if (method === "NEQUI") {
      if (!/^3\d{9}$/.test(onlyDigits(phone))) return setError("El celular de Nequi debe tener 10 dígitos y empezar por 3.");
      payload.phone = onlyDigits(phone);
      setBusy(true);
    } else {
      if (!bank) return setError("Elige tu banco.");
      if (doc.trim().length < 4) return setError("Escribe el número de documento del titular de la cuenta.");
      payload.pse = { userType, docType, doc: doc.trim(), bank };
      setBusy(true);
    }

    const res = await fetch(`/api/pay/${orderId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      if (data.transactionId) { setWaiting({ txId: data.transactionId, text: data.error }); poll(data.transactionId, method); return; }
      return setError(data.error ?? "No se pudo iniciar el pago.");
    }
    setWaiting({
      txId: data.transactionId,
      text: method === "NEQUI" ? "📱 Abre tu app Nequi y acepta la notificación de pago. Esta pantalla se actualiza sola."
        : method === "PSE" ? "🏦 Te estamos llevando a tu banco…"
        : "💳 Confirmando el pago con tu banco…",
    });
    poll(data.transactionId, method);
  }

  if (loadErr) return <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">{loadErr}</p>;
  if (!cfg) return <p className="animate-pulse text-sm text-gray-500">Cargando medios de pago…</p>;

  if (waiting) {
    return (
      <div className="space-y-4 rounded-2xl bg-doshi-50 p-6 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-doshi-200 border-t-doshi-600" />
        <p className="font-bold text-doshi-900">{waiting.text}</p>
        <p className="text-xs text-gray-500">No cierres esta página. Si ya pagaste, puedes ver el estado en <a href="/cuenta" className="font-bold text-doshi-700 underline">Mi cuenta</a>.</p>
      </div>
    );
  }

  const n = onlyDigits(num);
  const brand = brandOf(n);
  const input = "input";

  return (
    <form onSubmit={pay} className="space-y-5">
      {cfg.sandbox && (
        <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
          🧪 <b>Modo de pruebas:</b> no se cobra dinero real. Tarjeta aprobada <b>4242 4242 4242 4242</b> (rechazada 4111 1111 1111 1111), cualquier fecha futura y CVC.
          Nequi aprobado <b>3991111111</b> (rechazado 3992222222). PSE: elige “Banco que aprueba”.
        </div>
      )}

      <div role="tablist" className="grid grid-cols-3 gap-2">
        {METHODS.map((m) => (
          <button key={m.id} type="button" role="tab" aria-selected={method === m.id} onClick={() => { setMethod(m.id); setError(null); }}
            className={`rounded-2xl border-2 p-3 text-left transition ${method === m.id ? "border-doshi-600 bg-doshi-50" : "border-doshi-100 hover:border-doshi-300"}`}>
            <span className="text-2xl">{m.icon}</span>
            <p className="font-black text-doshi-950">{m.label}</p>
            <p className="hidden text-xs text-gray-500 sm:block">{m.hint}</p>
          </button>
        ))}
      </div>

      {method === "CARD" && (
        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2"><span className="label">Número de la tarjeta</span>
            <div className="relative">
              <input className={input} inputMode="numeric" autoComplete="cc-number" placeholder="0000 0000 0000 0000" value={num}
                onChange={(e) => setNum(onlyDigits(e.target.value).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "))} />
              {brand && <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded bg-doshi-100 px-2 py-0.5 text-[11px] font-black text-doshi-800">{brand}</span>}
            </div>
          </label>
          <label className="col-span-2"><span className="label">Nombre en la tarjeta</span>
            <input className={input} autoComplete="cc-name" value={holder} onChange={(e) => setHolder(e.target.value.toUpperCase())} />
          </label>
          <label><span className="label">Vence (MM/AA)</span>
            <input className={input} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={exp}
              onChange={(e) => { const d = onlyDigits(e.target.value).slice(0, 4); setExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d); }} />
          </label>
          <label><span className="label">CVC</span>
            <input className={input} inputMode="numeric" autoComplete="cc-csc" placeholder="123" value={cvc} onChange={(e) => setCvc(onlyDigits(e.target.value).slice(0, 4))} />
          </label>
          <label className="col-span-2"><span className="label">Cuotas <span className="font-normal text-gray-400">(solo tarjetas de crédito; débito = 1)</span></span>
            <select className={input} value={inst} onChange={(e) => setInst(+e.target.value)}>
              {[1, 2, 3, 4, 6, 9, 12, 18, 24, 36].map((c) => <option key={c} value={c}>{c === 1 ? "1 cuota" : `${c} cuotas`}</option>)}
            </select>
          </label>
        </div>
      )}

      {method === "NEQUI" && (
        <label className="block"><span className="label">Celular registrado en Nequi</span>
          <input className={input} inputMode="numeric" autoComplete="tel-national" placeholder="3001234567" value={phone} onChange={(e) => setPhone(onlyDigits(e.target.value).slice(0, 10))} />
          <span className="mt-1 block text-xs text-gray-500">Te llegará una notificación en la app Nequi para aprobar el pago.</span>
        </label>
      )}

      {method === "PSE" && (
        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2"><span className="label">Banco</span>
            <select className={input} value={bank} onChange={(e) => setBank(e.target.value)}>
              <option value="">Elige tu banco…</option>
              {cfg.banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
            </select>
          </label>
          <label className="col-span-2 sm:col-span-1"><span className="label">Tipo de persona</span>
            <select className={input} value={userType} onChange={(e) => setUserType(+e.target.value as 0 | 1)}>
              <option value={0}>Persona natural</option>
              <option value={1}>Persona jurídica (empresa)</option>
            </select>
          </label>
          <label className="col-span-2 sm:col-span-1"><span className="label">Tipo de documento</span>
            <select className={input} value={docType} onChange={(e) => setDocType(e.target.value)}>
              <option value="CC">Cédula de ciudadanía</option><option value="CE">Cédula de extranjería</option>
              <option value="NIT">NIT</option><option value="PP">Pasaporte</option><option value="TI">Tarjeta de identidad</option>
            </select>
          </label>
          <label className="col-span-2"><span className="label">Número de documento del titular de la cuenta</span>
            <input className={input} inputMode="numeric" value={doc} onChange={(e) => setDoc(e.target.value.replace(/[^0-9A-Za-z-]/g, "").slice(0, 20))} />
          </label>
        </div>
      )}

      <label className="flex items-start gap-2 text-xs text-gray-600">
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-doshi-600" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
        <span>Acepto el <a href={cfg.termsUrl} target="_blank" rel="noreferrer" className="font-bold text-doshi-700 underline">reglamento de Wompi</a>
          {cfg.personalDataUrl && <> y autorizo el <a href={cfg.personalDataUrl} target="_blank" rel="noreferrer" className="font-bold text-doshi-700 underline">tratamiento de mis datos personales</a></>}.</span>
      </label>

      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}

      <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-base">
        {busy ? <><Spinner />Procesando…</> : `Pagar ${formatCOP(total)}`}
      </button>
      <p className="text-center text-[11px] text-gray-400">🔒 Los datos de tu tarjeta van cifrados directamente a Wompi. Doshi Store no los ve ni los guarda.</p>
    </form>
  );
}
