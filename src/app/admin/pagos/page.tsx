import { requireAdmin } from "@/lib/auth";
import { wompiStatus } from "@/lib/wompi";
import { getTransferSettings } from "@/lib/transfer";
import { TransferForm } from "./transfer-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pagos (Wompi)" };

function Row({ ok, warn, label, detail }: { ok: boolean; warn?: boolean; label: string; detail: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black ${ok ? "bg-emerald-100 text-emerald-800" : warn ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>{ok ? "✓" : warn ? "!" : "✕"}</span>
      <div className="min-w-0"><p className="font-bold text-gray-900">{label}</p><div className="text-sm text-gray-600">{detail}</div></div>
    </li>
  );
}

export default async function PagosPage() {
  await requireAdmin();
  const [s, t] = await Promise.all([wompiStatus(), getTransferSettings()]);
  const want = s.env === "production" ? "prod" : "test";
  const site = s.siteUrl.replace(/\/$/, "");
  const webhook = `${site || "https://TU-DOMINIO"}/api/webhooks/wompi`;
  const ready = s.publicKey.ok && s.integrity.ok && s.events.ok && !s.merchant?.error && !s.demo;

  const mode = !s.demo && !s.publicKey.set
    ? { t: "⚠️ Pagos sin configurar", c: "bg-red-100 text-red-700", d: "No hay llaves de Wompi y el modo demo está apagado: los clientes no pueden pagar. Sigue los pasos de abajo." }
    : s.demo
    ? { t: "🧪 Pasarela simulada (demo)", c: "bg-amber-100 text-amber-800", d: "Aún no hay llaves de Wompi: el checkout abre una pasarela falsa para probar. No se cobra nada." }
    : s.env === "sandbox"
      ? { t: "🧪 Wompi en pruebas (sandbox)", c: "bg-sky-100 text-sky-800", d: "Los pagos pasan por Wompi de verdad, pero con datos de prueba. No se cobra dinero real." }
      : { t: "💳 Wompi en producción", c: "bg-emerald-100 text-emerald-800", d: "Los pagos son reales: el dinero llega a tu cuenta de Wompi." };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-doshi-950">💳 Pagos</h1>
        <p className="text-sm text-gray-500">Cómo te pagan los clientes: transferencia con QR / llave (sin comisión) o Wompi.</p>
      </div>
      <TransferForm s={t} qrVersion={String(Date.now())} />
      <h2 className="pt-2 text-lg font-black text-doshi-950">Wompi {t.mode === "transfer" && t.ready && <span className="text-sm font-semibold text-gray-500">(desactivado: los clientes pagan por transferencia)</span>}</h2>

      <section className={`rounded-2xl p-5 ${mode.c}`}>
        <p className="text-lg font-black">{mode.t}</p>
        <p className="text-sm">{mode.d}</p>
        {s.merchant?.name && <p className="mt-1 text-sm">Comercio en Wompi: <b>{s.merchant.name}</b></p>}
      </section>

      <section className="card p-5">
        <h2 className="font-black text-doshi-950">Revisión de la configuración</h2>
        <ul className="divide-y">
          <Row ok={s.publicKey.ok} label="Llave pública (WOMPI_PUBLIC_KEY)"
            detail={s.publicKey.set ? <>Configurada: <code>{s.publicKey.prefix}</code>{!s.publicKey.ok && <> — debe empezar por <code>pub_test_</code> (pruebas) o <code>pub_prod_</code> (producción)</>}</> : "Falta. Cópiala de Wompi → Desarrolladores."} />
          <Row ok={s.integrity.ok} label="Secreto de integridad (WOMPI_INTEGRITY_SECRET)"
            detail={s.integrity.set ? <>Configurado: <code>{s.integrity.prefix}</code>{!s.integrity.ok && <> — para este ambiente debe empezar por <code>{want}_integrity_</code></>}</> : "Falta. Está en Wompi → Desarrolladores → Secretos para integración técnica."} />
          <Row ok={s.events.ok} label="Secreto de eventos (WOMPI_EVENTS_SECRET)"
            detail={s.events.set ? <>Configurado: <code>{s.events.prefix}</code>{!s.events.ok && <> — para este ambiente debe empezar por <code>{want}_events_</code></>}</> : "Falta. Sin él la tienda no puede confirmar los pagos que llegan por PSE o Nequi."} />
          <Row ok={Boolean(s.merchant && !s.merchant.error)} warn={!s.merchant}
            label="Conexión con Wompi"
            detail={!s.merchant ? "Se revisa cuando pongas la llave pública." : s.merchant.error ?? <>Llave válida ✓{s.merchant.methods?.length ? <> · Medios habilitados: {s.merchant.methods.join(", ")}</> : null}</>} />
          <Row ok={!s.demoForced} warn label="Modo demo forzado (DEMO_PAYMENTS)"
            detail={s.demoForced ? <>Está en <code>true</code>. Con llaves reales se ignora, pero bórrala de Render (Environment) cuando termines las pruebas.</> : "Desactivado ✓"} />
          <Row ok={site.startsWith("https://")} label="Dirección de la tienda (NEXT_PUBLIC_SITE_URL)"
            detail={site ? <>Wompi devolverá al cliente a <code>{site}/pedido/resultado</code></> : "Falta: pon la dirección de la tienda, por ejemplo https://doshi-store.onrender.com"} />
        </ul>
        <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-bold ${ready ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {ready ? "✓ Todo listo: los clientes ya pueden pagar con Wompi." : "Completa lo que está en rojo y vuelve a cargar esta página (después de cada cambio de variables en Render, la tienda se reinicia sola)."}
        </p>
      </section>

      <section className="card space-y-3 p-5 text-sm text-gray-700">
        <h2 className="font-black text-doshi-950">URL de eventos (configúrala en Wompi)</h2>
        <p>En el panel de comercios de Wompi, en la sección de desarrolladores, pega esta dirección como <b>URL de eventos</b>. Wompi la usa para avisarle a la tienda cuando un pago se aprueba o se rechaza (clave para PSE y Nequi). Wompi pide una URL distinta por ambiente: configúrala en <b>pruebas</b> y también en <b>producción</b>.</p>
        <code className="block break-all rounded-xl bg-gray-100 px-3 py-2 font-bold text-gray-900">{webhook}</code>
      </section>

      <section className="card space-y-2 p-5 text-sm text-gray-700">
        <h2 className="font-black text-doshi-950">Pasos para activar Wompi</h2>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Crea tu cuenta en <a className="font-bold text-doshi-700 underline" href="https://comercios.wompi.co" target="_blank" rel="noreferrer">comercios.wompi.co</a> (gratis). Apenas te registras tienes llaves de <b>pruebas</b>.</li>
          <li>En Render → doshi-store → Environment pon: <code>WOMPI_PUBLIC_KEY</code>, <code>WOMPI_INTEGRITY_SECRET</code> y <code>WOMPI_EVENTS_SECRET</code> (las de pruebas primero).</li>
          <li>Configura la <b>URL de eventos</b> de arriba en Wompi.</li>
          <li>Guarda en Render (se reinicia sola) y vuelve a esta página: todo debe salir en verde.</li>
          <li>Haz una compra de prueba con los datos de prueba de Wompi (tarjeta aprobada y rechazada, PSE y Nequi) y revisa que el pedido cambie a “Pagado”.</li>
          <li>Cuando Wompi apruebe tu cuenta de producción (RUT/documento y cuenta bancaria), cambia las 3 variables por las de <b>producción</b> (<code>pub_prod_…</code>, <code>prod_integrity_…</code>, <code>prod_events_…</code>), configura la URL de eventos de producción y haz Redeploy.</li>
        </ol>
      </section>
    </div>
  );
}
