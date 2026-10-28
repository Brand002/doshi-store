// Datos de contacto y atención de la tienda (cámbialos aquí)
export const SITE = {
  name: "Doshi Store",
  country: "Colombia",
  supportEmail: "atencion_cliente@gmail.com",
  supportHours: "Lunes a sábado, 8:00 a. m. – 6:00 p. m.",
};

export const advisorMailto = () =>
  `mailto:${SITE.supportEmail}?subject=${encodeURIComponent("Quiero hablar con un asesor")}&body=${encodeURIComponent("Hola, necesito ayuda con:\n\nNúmero de pedido (si aplica):\n")}`;
