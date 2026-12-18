/* Horarios de despacho (sirve en el navegador y en el servidor).
   Envíoclick: la recolección es el mismo día si se programa antes de las 12:30 p. m. (lunes a viernes);
   después pasa al siguiente día hábil. La tienda usa un corte de 11:00 a. m. para alcanzar a confirmar el pago,
   empacar y generar la guía antes de ese límite. */

export const DISPATCH_CUTOFF_HOUR = 11; // pedidos pagados y confirmados antes de esta hora salen el mismo día
export const PICKUP_CUTOFF = { h: 12, m: 0 }; // la guía pide recolección para hoy solo si se genera antes de esta hora

/** Fecha y hora actual en Colombia (como Date "local" con los números de Bogotá) */
export function bogotaNow(from = new Date()) {
  return new Date(from.toLocaleString("en-US", { timeZone: "America/Bogota" }));
}
const weekday = (d: Date) => d.getDay() >= 1 && d.getDay() <= 5; // recolecciones: lunes a viernes
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** Siguiente día de recolección (lunes a viernes) a partir de mañana */
export function nextWeekday(d: Date) {
  let x = addDays(d, 1);
  while (!weekday(x)) x = addDays(x, 1);
  return x;
}

/** Día en que saldría el pedido si se paga ahora: hoy (antes del corte, lunes a viernes) o el siguiente día hábil */
export function dispatchDay(now = bogotaNow()) {
  const today = weekday(now) && now.getHours() < DISPATCH_CUTOFF_HOUR;
  return { date: today ? now : nextWeekday(now), today };
}

/** Llegada aprox.: días hábiles de la transportadora contados desde el despacho (lunes a sábado; sin contar festivos) */
export function arrivalDay(dispatch: Date, days: number) {
  let x = new Date(dispatch), left = Math.max(1, days);
  while (left > 0) { x = addDays(x, 1); if (x.getDay() !== 0) left--; }
  return x;
}

export const longDay = (d: Date) => d.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });
