import { CO_V4, CO_V6 } from "./co-ip-data";

/** Convierte una IPv6 (con :: y/o IPv4 al final) a número de 128 bits */
function v6ToBig(ip: string): bigint | null {
  let s = ip.toLowerCase().split("%")[0];
  const m4 = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (m4) { const n = v4ToNum(m4[1]); if (n === null) return null; s = s.slice(0, -m4[1].length) + ((n >>> 16).toString(16)) + ":" + ((n & 0xffff).toString(16)); }
  const [head, tail] = s.split("::");
  const h = head ? head.split(":") : [], t = tail !== undefined ? (tail ? tail.split(":") : []) : [];
  if (s.includes("::") ? h.length + t.length > 7 : h.length !== 8) return null;
  const parts = [...h, ...Array(8 - h.length - t.length).fill("0"), ...t];
  let r = 0n;
  for (const p of parts) { if (!/^[0-9a-f]{1,4}$/.test(p)) return null; r = (r << 16n) + BigInt(parseInt(p, 16)); }
  return r;
}
function v4ToNum(ip: string): number | null {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) return null;
  return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
}
const V6 = CO_V6.map(([pre, len]) => ({ base: v6ToBig(pre)!, shift: BigInt(128 - len) }));

/** Direcciones internas / de pruebas (no se bloquean: así funciona en local) */
export function isPrivateIp(ip: string) {
  return ip === "local" || ip === "::1" || ip.startsWith("127.") || ip.startsWith("10.") || ip.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[01])\./.test(ip) || /^f[cd]/i.test(ip) || /^fe80/i.test(ip);
}

/** ¿La IP pertenece a un bloque asignado a Colombia? (registros oficiales de LACNIC) */
export function isColombianIp(raw: string): boolean {
  const ip = raw.trim().replace(/^\[|\]$/g, "").replace(/^::ffff:(?=\d+\.)/i, "");
  if (ip.includes(".") && !ip.includes(":")) {
    const n = v4ToNum(ip);
    if (n === null) return false;
    // búsqueda binaria en la lista ordenada
    let lo = 0, hi = CO_V4.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, [s, c] = CO_V4[mid];
      if (n < s) hi = mid - 1; else if (n >= s + c) lo = mid + 1; else return true;
    }
    return false;
  }
  const b = v6ToBig(ip);
  if (b === null) return false;
  return V6.some((r) => b >> r.shift === r.base >> r.shift);
}

/** Registro solo desde Colombia (se puede apagar con REGISTRO_SOLO_COLOMBIA=false) */
export function registrationAllowedFrom(ip: string) {
  if (process.env.REGISTRO_SOLO_COLOMBIA === "false") return true;
  return isPrivateIp(ip) || isColombianIp(ip);
}

/** Celular o fijo colombiano → 10 dígitos (acepta +57, espacios y guiones). null si no es de Colombia */
export function colombianPhone(raw: string): string | null {
  let d = raw.replace(/[\s\-().]/g, "");
  if (d.startsWith("+57")) d = d.slice(3); else if (d.startsWith("0057")) d = d.slice(4); else if (d.length === 12 && d.startsWith("57")) d = d.slice(2);
  return /^(3\d{9}|60\d{8})$/.test(d) ? d : null;
}

export const ONLY_CO_MSG = "Por ahora solo se pueden crear cuentas desde Colombia 🇨🇴. Si estás en Colombia y te sale este aviso, apaga la VPN o el “Relay privado” de iCloud e intenta de nuevo.";
