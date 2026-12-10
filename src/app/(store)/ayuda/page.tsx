import Link from "next/link";
import { SITE, advisorMailto } from "@/lib/site";
import { formatCOP } from "@/lib/utils";
import { wompiOffered } from "@/lib/transfer";
import { BrandImage } from "@/components/logo";

export const metadata = { title: "Ayuda y preguntas frecuentes" };

export const dynamic = "force-dynamic";

export default async function HelpPage() {
  const wompi = await wompiOffered();
  const shipping = Number(process.env.SHIPPING_COST ?? 12000);
  const free = Number(process.env.FREE_SHIPPING_FROM ?? 0);

  const faqs: { q: string; a: React.ReactNode }[] = [
    { q: "¿Necesito una cuenta para comprar?", a: <>Sí. Para agregar productos al carrito y pagar debes <Link href="/registro" className="font-bold text-doshi-700">crear tu cuenta</Link> o <Link href="/login" className="font-bold text-doshi-700">iniciar sesión</Link>. Así guardamos tus datos de envío y puedes seguir tus pedidos.</> },
    { q: "¿Qué medios de pago aceptan?", a: wompi
      ? "Pagas de forma segura con Wompi (Bancolombia): PSE (débito desde tu cuenta bancaria), tarjetas débito y crédito Visa y Mastercard nacionales e internacionales, y Nequi. Los pagos se hacen en pesos colombianos."
      : "Pagas por transferencia Bre-B desde la app de cualquier banco o billetera (Nequi, Bancolombia, Daviplata…): al finalizar la compra te mostramos el total y el QR o la llave de la tienda. Luego nos envías la foto del comprobante (en la página de pago o por el chat) y, cuando lo verificamos, empezamos a alistar tu pedido. Los pagos se hacen en pesos colombianos." },
    { q: "¿Cuánto cuesta el envío?", a: <>{process.env.ENVIOCLICK_API_KEY ? <>El envío se calcula según tu ciudad y lo ves antes de pagar, en el checkout</> : <>El envío cuesta {formatCOP(shipping)}</>}{free > 0 && <> y es <b>gratis en compras desde {formatCOP(free)}</b></>}. Hacemos envíos a todo {SITE.country}.</> },
    { q: "¿Cuánto tarda en llegar mi pedido?", a: "Cuando tu pago es aprobado, alistamos tu pedido y lo enviamos con la transportadora. El tiempo de entrega depende de tu ciudad; verás el estado y el número de guía en tu cuenta." },
    { q: "¿Cómo veo el estado de mi pedido?", a: <>Entra a <Link href="/cuenta" className="font-bold text-doshi-700">Mi cuenta</Link>. Ahí ves cada pedido con su estado (pagado, alistando, enviado o entregado), la transportadora y el número de guía.</> },
    wompi
      ? { q: "Mi pago fue rechazado o quedó pendiente, ¿qué hago?", a: "Si fue rechazado no se hizo ningún cobro: puedes intentarlo de nuevo con el botón “Pagar ahora” en Mi cuenta. Los pagos por PSE pueden tardar unos minutos en confirmarse." }
      : { q: "Ya pagué, ¿cuándo se confirma mi pedido?", a: "Tu pedido queda en “Pago en revisión” mientras verificamos el comprobante; te avisamos por el chat apenas lo aprobemos. Si no pudimos confirmar la transferencia, te escribimos el motivo y puedes enviar el comprobante de nuevo desde Mi cuenta." },
    { q: "¿Puedo cancelar mi pedido?", a: `Escríbenos a ${SITE.supportEmail} con tu número de pedido lo antes posible. Si aún no ha sido enviado, lo cancelamos y te ayudamos con el reembolso.` },
    { q: "¿Hacen cambios o devoluciones?", a: `Si tu producto llegó con algún defecto o no es el que pediste, escríbenos a ${SITE.supportEmail} con fotos y tu número de pedido y te ayudamos.` },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <header className="text-center">
        <span className="flex justify-center"><BrandImage place="pages" /></span>
        <h1 className="mt-2 text-3xl font-black text-doshi-950">¿En qué te ayudamos?</h1>
        <p className="text-gray-500">Encuentra respuestas rápidas o habla con un asesor.</p>
      </header>

      <section id="preguntas" className="scroll-mt-28">
        <h2 className="mb-4 text-xl font-black text-doshi-900">Preguntas frecuentes</h2>
        <div className="space-y-2">
          {faqs.map((f) => (
            <details key={f.q} className="card group p-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-bold">
                {f.q}
                <span className="text-doshi-500 transition group-open:rotate-45">＋</span>
              </summary>
              <div className="px-4 pb-4 text-sm leading-relaxed text-gray-600">{f.a}</div>
            </details>
          ))}
        </div>
      </section>

      <section id="asesor" className="card scroll-mt-28 space-y-4 bg-gradient-to-br from-doshi-50 to-white p-6 text-center">
        <h2 className="text-xl font-black text-doshi-900">💬 Ayuda con un asesor</h2>
        <p className="text-gray-600">¿No encontraste lo que buscabas? Escríbenos y un asesor te responde lo antes posible.</p>
        <a href={advisorMailto()} className="btn-primary px-6 py-3 text-base">Escribir a un asesor</a>
        <div className="space-y-1 text-sm text-gray-600">
          <p>✉️ Correo de atención: <a href={`mailto:${SITE.supportEmail}`} className="font-bold text-doshi-700">{SITE.supportEmail}</a></p>
          <p>🕘 {SITE.supportHours}</p>
          <p className="text-xs text-gray-400">Si es sobre un pedido, incluye tu número de referencia (ej: DOSHI-20261028-XXXX).</p>
        </div>
      </section>
    </div>
  );
}
