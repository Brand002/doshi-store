import Link from "next/link";
import { LegalDoc } from "@/components/legal-doc";
import { OpenChatLink } from "@/components/open-chat-button";
import { SITE } from "@/lib/site";
import { wompiOffered } from "@/lib/transfer";
import { formatCOP } from "@/lib/utils";

export const metadata = { title: "Términos y condiciones" };

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const wompi = await wompiOffered();
  const shipping = Number(process.env.SHIPPING_COST ?? 12000);
  const free = Number(process.env.FREE_SHIPPING_FROM ?? 0);
  const mail = <OpenChatLink />;
  return (
    <LegalDoc
      title="Términos y condiciones"
      other={{ href: "/privacidad", label: "Política de tratamiento de datos personales" }}
      intro={<p>Estos términos regulan el uso de la tienda virtual {SITE.name} ({SITE.url}) y las compras que hagas en ella. Al crear tu cuenta o comprar, confirmas que los leíste y los aceptas. Se aplican junto con el <b>Estatuto del Consumidor (Ley 1480 de 2011)</b>, la <b>Ley 527 de 1999</b> de comercio electrónico y demás normas de Colombia.</p>}
      sections={[
        { id: "quienes", t: "Quiénes somos", c: <p><b>{SITE.legalName}</b>{SITE.legalId && <> · {SITE.legalId}</>}, con domicilio en {SITE.city}. Vendemos productos de la marca Doshi (mugs, camisetas, pines, stickers y más). Contacto: {mail} · {SITE.supportHours}.</p> },
        { id: "cuenta", t: "Tu cuenta", c: <>
          <ul>
            <li>Para comprar necesitas una cuenta. Debes ser mayor de 18 años o comprar a través de tu representante legal.</li>
            <li>Los datos que registres deben ser reales y estar actualizados, en especial tu dirección y teléfono: de ellos depende que tu pedido llegue.</li>
            <li>Tu contraseña es personal. Eres responsable de lo que se haga con tu cuenta; si crees que alguien más la usa, cámbiala y avísanos.</li>
            <li>Podemos inhabilitar cuentas que se usen para fraudes o que incumplan estos términos.</li>
          </ul>
        </> },
        { id: "datos", t: "Uso de tus datos personales", c: <p>Para crear tu cuenta y enviarte tus compras necesitamos tus datos de identificación, contacto y dirección. Los tratamos según nuestra <Link href="/privacidad" className="font-bold text-doshi-700">Política de tratamiento de datos personales</Link>, que debes aceptar al registrarte. Allí explicamos para qué los usamos, con quién los compartimos (pagos y transportadoras), las cookies que usamos (sesión y estadísticas anónimas de visitas) y cómo ejercer tus derechos.</p> },
        { id: "productos", t: "Productos, precios y disponibilidad", c: <>
          <ul>
            <li>Los precios están en pesos colombianos (COP). Antes de pagar verás el valor total: productos, envío y descuentos.</li>
            <li>Las fotos muestran el diseño real del producto, pero los colores pueden variar un poco según tu pantalla.</li>
            <li>En las camisetas debes escoger la talla antes de agregarlas al carrito; revisa bien la talla antes de pagar.</li>
            <li><b>Promociones:</b> cuando un producto está en oferta mostramos el precio anterior tachado y el porcentaje de descuento. La promoción aplica a las compras pagadas mientras esté publicada en la tienda o hasta agotar las unidades disponibles, y no se acumula con otras promociones salvo que se indique.</li>
            <li>Las unidades disponibles se confirman al momento de pagar. Si por un error un producto se agota después de tu pago, te avisaremos y te devolveremos el dinero completo o te ofreceremos un cambio, como prefieras.</li>
          </ul>
        </> },
        { id: "pagos", t: "Pagos", c: wompi
          ? <p>Los pagos se hacen a través de <b>Wompi</b> (Bancolombia) con PSE, tarjetas débito o crédito y Nequi. {SITE.name} no recibe ni guarda los datos de tus tarjetas o cuentas. Tu pedido se confirma cuando Wompi aprueba el pago; si es rechazado, no se hace ningún cobro y puedes intentarlo de nuevo desde Mi cuenta.</p>
          : <p>Los pagos se hacen por <b>transferencia Bre-B</b> (QR o llave de la tienda) desde la app de tu banco o billetera. Después de pagar debes enviarnos el comprobante; tu pedido se confirma cuando verificamos que el dinero llegó. Si no podemos confirmarlo, te avisamos el motivo y puedes enviar el comprobante de nuevo. {SITE.name} nunca te pedirá claves ni datos de tus cuentas.</p> },
        { id: "cupones", t: "Cupones de descuento", c: <p>Cada cupón tiene sus propias condiciones (vigencia, compra mínima, número de usos). Se aplica uno por pedido, no se cambia por dinero y puede desactivarse si se usa de forma fraudulenta.</p> },
        { id: "envios", t: "Envíos", c: <>
          <ul>
            <li>Enviamos a todo Colombia con transportadoras aliadas. {process.env.ENVIOCLICK_API_KEY ? <>El valor del envío depende de la ciudad de destino</> : <>El envío cuesta {formatCOP(shipping)}</>}{free > 0 && <> y es gratis en compras desde {formatCOP(free)}</>}; el valor exacto siempre se muestra antes de pagar. El valor de envío que aparece en la página de cada producto es una referencia aproximada (por ejemplo, a Bogotá) y puede variar según tu ciudad, el peso y el tamaño del pedido.</li>
            <li>Alistamos tu pedido cuando el pago es aprobado. El tiempo de entrega depende de tu ciudad y de la transportadora; en Mi cuenta verás el estado y el número de guía.</li>
            <li>Si la dirección está mal o nadie recibe y el paquete vuelve, el nuevo envío puede tener costo.</li>
            <li>Revisa el paquete al recibirlo. Si llega abierto o dañado, déjalo anotado con la transportadora y escríbenos con fotos.</li>
          </ul>
        </> },
        { id: "retracto", t: "Derecho de retracto", c: <>
          <p>Como compras a distancia, tienes <b>derecho de retracto</b> (artículo 47 de la Ley 1480 de 2011): puedes arrepentirte de tu compra dentro de los <b>5 días hábiles</b> siguientes a la entrega.</p>
          <ul>
            <li>Escríbenos a {mail} con tu número de pedido dentro de ese plazo.</li>
            <li>El producto debe devolverse sin uso, en el mismo estado en que lo recibiste y con su empaque.</li>
            <li>Los costos de transporte de la devolución corren por tu cuenta.</li>
            <li>Te devolvemos el dinero pagado dentro de los 30 días calendario siguientes a tu solicitud.</li>
            <li>No aplica a productos hechos o personalizados según tus indicaciones, ni a los demás casos que excluye la ley.</li>
          </ul>
        </> },
        { id: "garantia", t: "Garantía, cambios y devoluciones", c: <>
          <p>Todos nuestros productos tienen la <b>garantía legal</b> de calidad e idoneidad. Si un producto llega con un defecto de fabricación, o no es el que pediste (diseño o talla diferente), escríbenos con fotos y tu número de pedido: lo reparamos, lo cambiamos o te devolvemos el dinero, según corresponda, y nosotros asumimos el envío.</p>
          <p>No cubre daños por mal uso, accidentes, lavado o cuidado inadecuado, ni el desgaste normal.</p>
        </> },
        { id: "reversion", t: "Reversión del pago", c: <p>Si pagaste por un medio electrónico, puedes solicitar la <b>reversión del pago</b> (artículo 51 de la Ley 1480 de 2011) cuando hayas sido víctima de fraude, la operación no haya sido solicitada por ti, el producto no se haya recibido, o no corresponda a lo pedido o esté defectuoso. Debes pedirla dentro de los 5 días hábiles siguientes a conocer el hecho, escribiéndonos a nosotros y a la entidad emisora de tu medio de pago, y devolver el producto cuando aplique.</p> },
        { id: "comunidad", t: "Chat de la comunidad", c: <>
          <ul>
            <li>El chat de los doshis es un espacio público para conversar entre clientes. Lo que escribas lo pueden leer otras personas.</li>
            <li>Solo se permite texto. No compartas datos personales tuyos ni de otros (teléfonos, direcciones, documentos, contraseñas).</li>
            <li>No se permiten insultos, acoso, spam, publicidad ni contenido ofensivo o ilegal. Podemos borrar mensajes y bloquear a quien incumpla estas reglas.</li>
            <li>Los mensajes se borran automáticamente cada lunes.</li>
          </ul>
        </> },
        { id: "propiedad", t: "Propiedad intelectual", c: <p>La marca Doshi, sus personajes, diseños, fotos y textos de la tienda pertenecen a {SITE.legalName}. No puedes copiarlos, reproducirlos ni usarlos con fines comerciales sin nuestra autorización escrita.</p> },
        { id: "cambios", t: "Cambios a estos términos", c: <p>Podemos actualizar estos términos. Los cambios rigen desde su publicación y no afectan las compras que ya hiciste. Si el cambio es importante, te pediremos aceptarlo de nuevo.</p> },
        { id: "ley", t: "Ley aplicable y reclamos", c: <p>Estos términos se rigen por las leyes de Colombia. Si tienes un problema, escríbenos primero a {mail} y lo resolvemos contigo. También puedes acudir a la <b>Superintendencia de Industria y Comercio (SIC)</b>, autoridad de protección al consumidor.</p> },
      ]}
    />
  );
}
