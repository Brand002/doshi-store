// Datos de contacto y atención de la tienda (cámbialos aquí)
export const SITE = {
  name: "Doshi Store",
  country: "Colombia",
  supportEmail: "atencion_cliente@gmail.com",
  supportHours: "Lunes a sábado, 8:00 a. m. – 6:00 p. m.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://doshi-store.onrender.com",
  // Responsable de los datos personales (Ley 1581 de 2012). Completa el nombre legal y el NIT o cédula del dueño.
  legalName: "Doshi Store",
  legalId: "", // ej: "NIT 900.000.000-0" o "C.C. 1.000.000.000"
  city: "Girardot, Cundinamarca, Colombia",
  // Comprobantes de compra: nota tributaria que sale en el PDF (ej: "No responsable de IVA"). Vacío = no se muestra.
  taxNote: "",
};

/** Versión vigente de los Términos y la Política de datos. Si los cambias, cambia esta fecha:
 *  a los usuarios que aceptaron una versión anterior se les pedirá aceptar la nueva al comprar. */
export const LEGAL_VERSION = "2026-12-03";
export const LEGAL_DATE = "3 de diciembre de 2026";

export const advisorMailto = () =>
  `mailto:${SITE.supportEmail}?subject=${encodeURIComponent("Quiero hablar con un asesor")}&body=${encodeURIComponent("Hola, necesito ayuda con:\n\nNúmero de pedido (si aplica):\n")}`;
