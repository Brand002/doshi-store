// Lógica compartida (cliente y servidor) de las guías de envío
import type { GuideParty, GuidePackage } from "@/db/schema";

export const CARRIERS = ["Servientrega", "Interrapidísimo", "Coordinadora", "Envía", "4-72", "TCC", "DHL", "FedEx", "Entrega propia"];
export const SERVICES = ["ESTÁNDAR", "EXPRESS", "INTERNACIONAL"];
export const CURRENCIES = [["COP", "COP · peso colombiano"], ["USD", "USD · dólar"], ["MXN", "MXN · peso mexicano"], ["PEN", "PEN · sol"], ["CLP", "CLP · peso chileno"]] as const;
export const COUNTRIES = ["Colombia", "México", "Perú", "Chile", "Argentina", "Ecuador", "Venezuela", "Panamá", "Costa Rica", "Guatemala", "El Salvador", "Honduras", "Nicaragua", "Bolivia", "Paraguay", "Uruguay", "República Dominicana", "Puerto Rico", "Brasil", "Estados Unidos"];
export const DEPARTAMENTOS = ["Amazonas", "Antioquia", "Arauca", "Atlántico", "Bogotá D.C.", "Bolívar", "Boyacá", "Caldas", "Caquetá", "Casanare", "Cauca", "Cesar", "Chocó", "Córdoba", "Cundinamarca", "Guainía", "Guaviare", "Huila", "La Guajira", "Magdalena", "Meta", "Nariño", "Norte de Santander", "Putumayo", "Quindío", "Risaralda", "San Andrés y Providencia", "Santander", "Sucre", "Tolima", "Valle del Cauca", "Vaupés", "Vichada"];

export const emptyParty = (over: Partial<GuideParty> = {}): GuideParty => ({ nombre: "", doc: "", tel: "", email: "", dir: "", barrio: "", ciudad: "", depto: "", pais: "Colombia", cp: "", ...over });
export const emptyPackage = (over: Partial<GuidePackage> = {}): GuidePackage => ({ peso: "", largo: "", ancho: "", alto: "", piezas: "1", contenido: "", valor: "", moneda: "COP", ...over });
export const DEFAULT_SENDER = emptyParty({ nombre: "Tienda Puky", ciudad: "Girardot", depto: "Cundinamarca" });

/** Peso volumétrico (L×A×H ÷ 5000) en kg; 0 si faltan medidas */
export function volKg(p: GuidePackage) {
  const l = +p.largo, a = +p.ancho, h = +p.alto;
  return l > 0 && a > 0 && h > 0 ? (l * a * h) / 5000 : 0;
}

export function money(v: string | number | null | undefined, cur = "COP") {
  if (v === "" || v == null || isNaN(+v)) return "—";
  try {
    return new Intl.NumberFormat("es-CO", { style: "currency", currency: cur, maximumFractionDigits: cur === "USD" ? 2 : 0 }).format(+v);
  } catch {
    return `${cur} ${v}`;
  }
}

const pad = (n: number) => String(n).padStart(2, "0");
/** Fecha en hora de Colombia (igual en el servidor y en el navegador) */
export const fdate = (d: Date | string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(new Date(d)).map((p) => [p.type, p.value]),
  );
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour === "24" ? "00" : parts.hour}:${parts.minute}`;
};

/** Dígito de control Luhn */
export function luhn(num: string) {
  let s = 0, dbl = true;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = +num[i];
    if (dbl) { n *= 2; if (n > 9) n -= 9; }
    s += n; dbl = !dbl;
  }
  return (10 - (s % 10)) % 10;
}

/** Número de guía: PK + AAMMDD + 5 dígitos aleatorios + dígito de control */
export function makeTracking(date = new Date()) {
  const ymd = String(date.getFullYear()).slice(2) + pad(date.getMonth() + 1) + pad(date.getDate());
  const base = ymd + String(Math.floor(Math.random() * 1e5)).padStart(5, "0");
  return "PK" + base + luhn(base);
}

export type GuideForm = {
  id?: string;
  tracking?: string;
  orderId?: string | null;
  orderRef?: string | null;
  carrier: string;
  service: string;
  payment: "contado" | "contraentrega";
  codAmount: string;
  notes: string;
  sender: GuideParty;
  recipient: GuideParty;
  pkg: GuidePackage;
};

/** Valida una guía; devuelve el primer error o null */
export function validateGuide(g: GuideForm): string | null {
  const r = g.recipient, s = g.sender, p = g.pkg;
  if (!s.nombre.trim() || !s.ciudad.trim()) return "El remitente necesita nombre y ciudad.";
  const req: [string, string][] = [[r.nombre, "nombre del destinatario"], [r.tel, "teléfono del destinatario"], [r.dir, "dirección"], [r.ciudad, "ciudad"], [r.depto, "departamento / estado"], [r.cp, "código postal"], [p.peso, "peso"], [p.contenido, "contenido"], [p.valor, "valor declarado"]];
  for (const [v, name] of req) if (!String(v ?? "").trim()) return `Falta el ${name}.`;
  if (+p.peso <= 0) return "El peso debe ser mayor que 0.";
  if (r.pais === "Colombia" && !/^\d{6}$/.test(r.cp.trim())) return "El código postal en Colombia debe tener 6 dígitos.";
  if (g.payment === "contraentrega" && !(+g.codAmount > 0)) return "Indica el valor a cobrar en contraentrega.";
  return null;
}
