import { requireAdmin } from "@/lib/auth";
import { EC_CARRIERS, ecKeyHint, ecKeySet, getEcSettings } from "@/lib/envioclick";
import { getFinanceSettings } from "@/lib/finance";
import { getSender } from "@/lib/shipments";
import { daneCode } from "@/lib/dane";
import { EcSettingsForm, EcTest } from "./forms";
import { db, categories } from "@/db";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Envíos (Envíoclick)" };

function Row({ ok, label, detail }: { ok: boolean; label: string; detail: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black ${ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}>{ok ? "✓" : "✕"}</span>
      <div className="min-w-0"><p className="font-bold text-gray-900">{label}</p><div className="text-sm text-gray-600">{detail}</div></div>
    </li>
  );
}

export default async function EnviosPage() {
  await requireAdmin();
  const [s, sender, fin, cats] = await Promise.all([getEcSettings(), getSender(), getFinanceSettings(), db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.position), asc(categories.name))]);
  const key = ecKeySet();
  const hint = ecKeyHint();
  const ua = Boolean(process.env.ENVIOCLICK_USER_AGENT?.trim());
  const senderOk = Boolean(sender.nombre && sender.tel && sender.email && sender.dir && daneCode(sender.ciudad, sender.depto));
  const mode = !key || !s.enabled
    ? { t: "📦 Tarifa fija", c: "bg-gray-100 text-gray-800", d: `El checkout cobra la tarifa fija (SHIPPING_COST) y las guías se hacen a mano.${!key ? " Falta la API key de Envíoclick." : ""}` }
    : s.sandbox
      ? { t: "🧪 Envíoclick en pruebas", c: "bg-sky-100 text-sky-800", d: "El checkout cobra la tarifa real según la ciudad, pero las guías son de prueba: no se cobran ni pasan a recoger." }
      : { t: "🚚 Envíoclick en producción", c: "bg-emerald-100 text-emerald-800", d: "Tarifa real en el checkout y guías reales: se descuentan de tu saldo en Envíoclick." };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-doshi-950">🚚 Envíos con Envíoclick</h1>
        <p className="text-sm text-gray-500">Cotiza con varias transportadoras, genera la guía con recolección y sigue el envío desde cada pedido.</p>
      </div>
      <section className={`rounded-2xl p-5 ${mode.c}`}><p className="text-lg font-black">{mode.t}</p><p className="text-sm">{mode.d}</p></section>

      <section className="card p-5">
        <h2 className="font-black text-doshi-950">Revisión de la configuración</h2>
        <ul className="divide-y">
          <Row ok={key} label="API key (ENVIOCLICK_API_KEY)" detail={key && hint ? <>Configurada · termina en <code className="font-bold">…{hint.last4}</code> ({hint.length} caracteres){!hint.uuid && <span className="block font-semibold text-red-600">No tiene el formato de una API key de Envíoclick (debe verse como 6a8b…-…-…-…-…). Cópiala otra vez con el botón de copiar.</span>}{hint.cleaned && hint.uuid && <span className="block text-xs text-gray-500">Tenía espacios o saltos de línea; la tienda los quita sola.</span>}<span className="block text-xs text-gray-500">Compárala con la que aparece en Envíoclick → Mi cuenta → API Key: deben terminar igual.</span></> : "Falta. Cópiala de Envíoclick → Mi cuenta → API Key / Desarrolladores y pégala en Render → Environment."} />
          <Row ok={ua} label="User-Agent (ENVIOCLICK_USER_AGENT)" detail={ua ? "Configurado ✓" : "Falta. Está en la misma pestaña de Envíoclick (ej. EcUserAgent-2/…)."} />
          <Row ok={senderOk} label="Remitente (dónde recogen los paquetes)"
            detail={senderOk ? <>{sender.nombre} · {sender.dir}, {sender.ciudad} · {sender.tel}</> : "Completa nombre, celular, correo, dirección y ciudad en el formulario “Remitente” de abajo."} />
        </ul>
        {key && <EcTest />}
      </section>

      <EcSettingsForm s={s} carriers={EC_CARRIERS} sender={sender} packagingCost={fin.packagingCost} cats={cats} />

      <section className="card space-y-2 p-5 text-sm text-gray-600">
        <h2 className="font-black text-doshi-950">¿Cómo funciona?</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>En el checkout el cliente elige departamento y ciudad; la tienda cotiza y le muestra el valor y la transportadora.</li>
          <li>Cuando apruebas el pago, en el pedido pulsas <b>Generar guía Envíoclick</b> (o se genera sola al pasar a “Alistando” si activas esa opción).</li>
          <li>Imprimes la etiqueta, la pegas en el paquete y la transportadora pasa a recogerlo el día elegido.</li>
          <li>El rastreo se actualiza solo: el pedido pasa a “Enviado” y luego a “Entregado”.</li>
        </ol>
        <p className="rounded-lg bg-amber-50 p-2 text-amber-800">En producción, cada guía se paga con el saldo de tu monedero de Envíoclick (Abonar saldo). Sin saldo, la guía no se genera.</p>
      </section>
    </div>
  );
}
