import Link from "next/link";
import { LegalDoc } from "@/components/legal-doc";
import { OpenChatLink } from "@/components/open-chat-button";
import { wompiOffered } from "@/lib/transfer";
import { SITE } from "@/lib/site";

export const metadata = { title: "Política de tratamiento de datos personales" };

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const wompi = await wompiOffered();
  const mail = <a href={`mailto:${SITE.supportEmail}`} className="font-bold text-doshi-700">{SITE.supportEmail}</a>;
  return (
    <LegalDoc
      title="Política de tratamiento de datos personales"
      other={{ href: "/terminos", label: "Términos y condiciones" }}
      intro={<p>En {SITE.name} cuidamos tu información. Esta política explica qué datos personales recogemos, para qué los usamos, con quién los compartimos y cómo puedes ejercer tus derechos, de acuerdo con la <b>Ley 1581 de 2012</b>, el <b>Decreto 1377 de 2013</b> (compilado en el Decreto 1074 de 2015) y demás normas de protección de datos de Colombia.</p>}
      sections={[
        { id: "responsable", t: "Responsable del tratamiento", c: <>
          <p><b>{SITE.legalName}</b>{SITE.legalId && <> · {SITE.legalId}</>}<br />Domicilio: {SITE.city}<br />Correo: {mail}<br />Sitio web: {SITE.url}</p>
          <p>Para cualquier consulta, reclamo o solicitud sobre tus datos personales escríbenos por <OpenChatLink />.</p>
        </> },
        { id: "datos", t: "Qué datos recogemos", c: <>
          <ul>
            <li><b>De identificación y contacto:</b> nombre completo, correo electrónico, teléfono, tipo y número de documento.</li>
            <li><b>De envío:</b> dirección, ciudad, departamento, país y código postal.</li>
            <li><b>De tu cuenta:</b> contraseña (guardada cifrada; nadie puede verla, ni siquiera nosotros), preferencias de apariencia e historial de pedidos.</li>
            <li><b>De atención:</b> los mensajes que escribes en el chat de ayuda o al asesor.</li>
            <li><b>Chat de la comunidad:</b> los mensajes que publiques son públicos para los demás visitantes, junto a tu primer nombre e inicial del apellido (si tienes sesión) o un alias "Doshi #número". Se borran automáticamente cada lunes.</li>
            <li><b>Fotos que envías por el chat</b> (por ejemplo, de tu pedido recibido): las usamos para atenderte y, <b>solo si marcas la autorización</b> al enviarlas, para publicarlas en nuestras redes sociales sin tus datos personales. Se borran de nuestra base de datos a los <b>5 días</b>; si ya se publicaron con tu autorización, puedes pedirnos retirarlas cuando quieras.</li>
            <li><b>Técnicos:</b> una cookie de sesión para mantenerte conectado y el carrito guardado en tu navegador.</li>
            <li><b>De uso de la tienda (estadísticas):</b> qué páginas y productos visitas, cuándo, si agregas algo al carrito y si entras desde celular o computador. Se asocian a un identificador anónimo al azar guardado en una cookie propia y, si tienes la sesión iniciada, a tu cuenta. <b>No guardamos tu dirección IP</b> ni el detalle de tu navegador, y no usamos cookies de terceros ni de publicidad.</li>
          </ul>
          <p><b>No guardamos los datos de tus tarjetas ni de tu cuenta bancaria:</b> {wompi ? "el pago lo procesa directamente Wompi." : "pagas por transferencia desde la app de tu banco y solo guardamos el comprobante que nos envías para verificar el pago."} Tampoco pedimos datos sensibles (salud, origen racial, creencias, etc.).</p>
        </> },
        { id: "finalidades", t: "Para qué usamos tus datos", c: <>
          <p>Usamos tus datos únicamente para:</p>
          <ul>
            <li>Crear y administrar tu cuenta.</li>
            <li>Procesar tus pedidos y pagos, y confirmarte su estado.</li>
            <li><b>Enviar tus productos:</b> generar la guía y entregar a la transportadora tu nombre, documento, teléfono y dirección.</li>
            <li>Atender tus preguntas, cambios, garantías, retractos y reclamos.</li>
            <li>Cumplir obligaciones legales, contables y tributarias.</li>
            <li>Proteger la tienda y a los usuarios contra fraudes y usos indebidos.</li>
            <li><b>Medir el uso de la tienda</b> (visitas, productos más vistos, clientes nuevos y frecuentes) para mejorar el catálogo, la atención y la experiencia de compra. Estas estadísticas solo las ve el equipo de {SITE.name}.</li>
            <li>Solo si lo autorizas aparte: enviarte promociones, cupones y novedades. Puedes retirar este permiso cuando quieras.</li>
          </ul>
          <p>No vendemos ni alquilamos tus datos a nadie.</p>
        </> },
        { id: "terceros", t: "Con quién los compartimos", c: <>
          <p>Para prestar el servicio, algunos proveedores tratan datos por cuenta nuestra (encargados), solo para la finalidad indicada:</p>
          <ul>
            {wompi && <li><b>Wompi (Bancolombia):</b> procesamiento de los pagos.</li>}
            <li><b>Transportadoras</b> (por ejemplo Servientrega, Interrapidísimo u otras): entrega de tus pedidos.</li>
            <li><b>Proveedores de tecnología:</b> alojamiento de la tienda y de la base de datos (Render) y el asistente automático del chat (Google Gemini).</li>
          </ul>
          <p>Algunos de estos proveedores tienen servidores fuera de Colombia. Al aceptar esta política autorizas esa <b>transmisión internacional</b> de datos, que se hace con proveedores que ofrecen medidas de seguridad adecuadas. También entregaremos datos a autoridades cuando una ley o una orden judicial lo exija.</p>
        </> },
        { id: "cookies", t: "Cookies", c: <>
          <p>Usamos solo cookies propias, necesarias para que la tienda funcione y para medir su uso:</p>
          <ul>
            <li><b>Sesión:</b> te mantiene conectado a tu cuenta. Sin ella no puedes comprar.</li>
            <li><b>Estadísticas (dvid):</b> un identificador anónimo al azar que nos permite contar visitantes únicos y saber si alguien ya había visitado la tienda. Dura hasta 1 año en tu navegador.</li>
          </ul>
          <p>No usamos cookies de publicidad ni de terceros. Puedes borrar las cookies desde la configuración de tu navegador cuando quieras; si borras la de sesión, tendrás que volver a iniciar sesión.</p>
        </> },
        { id: "derechos", t: "Tus derechos", c: <>
          <p>Como titular de los datos puedes, de forma gratuita:</p>
          <ul>
            <li>Conocer, actualizar y rectificar tus datos (muchos los puedes cambiar tú mismo en <Link href="/cuenta?seccion=datos" className="font-bold text-doshi-700">Mi cuenta</Link>).</li>
            <li>Pedir prueba de la autorización que nos diste.</li>
            <li>Ser informado sobre el uso que le damos a tus datos.</li>
            <li>Revocar la autorización o pedir que borremos tus datos, cuando no exista un deber legal o contractual de conservarlos (por ejemplo, la información de pedidos ya facturados).</li>
            <li>Presentar quejas ante la <b>Superintendencia de Industria y Comercio (SIC)</b>, después de haber hecho tu consulta o reclamo ante nosotros.</li>
          </ul>
        </> },
        { id: "procedimiento", t: "Cómo hacer consultas y reclamos", c: <>
          <p>Escríbenos por <OpenChatLink /> con la sesión de tu cuenta iniciada, indicando tu nombre, tu documento, lo que solicitas y, si aplica, los documentos que lo soporten.</p>
          <ul>
            <li><b>Consultas:</b> respondemos en máximo <b>10 días hábiles</b> (si no es posible, te avisamos y respondemos en máximo 5 días hábiles más).</li>
            <li><b>Reclamos</b> (corregir, actualizar, suprimir o revocar): respondemos en máximo <b>15 días hábiles</b> (prorrogables hasta 8 días hábiles más, avisándote el motivo). Si el reclamo está incompleto te pediremos completarlo dentro de los 5 días siguientes.</li>
          </ul>
        </> },
        { id: "conservacion", t: "Seguridad y tiempo de conservación", c: <>
          <p>Protegemos la información con conexión cifrada (HTTPS), contraseñas cifradas, acceso restringido al personal autorizado y reglas de seguridad en la base de datos.</p>
          <p>Conservamos tus datos mientras tengas cuenta con nosotros y, después, solo el tiempo que exijan las normas contables, tributarias o de protección al consumidor. Los registros de visitas (estadísticas) se borran automáticamente a los <b>90 días</b>.</p>
        </> },
        { id: "menores", t: "Menores de edad", c: <p>La tienda está dirigida a mayores de 18 años. Si eres menor de edad, tu padre, madre o representante legal debe crear la cuenta y hacer las compras por ti.</p> },
        { id: "cambios", t: "Cambios a esta política", c: <p>Si cambiamos esta política te lo informaremos en la tienda y, cuando el cambio afecte el uso de tus datos, te pediremos aceptarla de nuevo. Esta política rige desde la fecha de última actualización indicada arriba.</p> },
      ]}
    />
  );
}
