// Genera src/lib/geo/co-ip-data.ts con los bloques de IP asignados a Colombia (registros oficiales LACNIC/RIPE).
// Uso: node scripts/gen-co-ip.mjs delegated-lacnic-extended-latest [delegated-ripencc-extended-latest ...]
import { readFileSync, writeFileSync } from "node:fs";
const v4 = [], v6 = [];
for (const f of process.argv.slice(2)) {
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const p = line.split("|");
    if (p[1] !== "CO" || (p[6] !== "allocated" && p[6] !== "assigned")) continue;
    if (p[2] === "ipv4") { const [a, b, c, d] = p[3].split(".").map(Number); v4.push([((a << 24) >>> 0) + (b << 16) + (c << 8) + d, Number(p[4])]); }
    if (p[2] === "ipv6") v6.push([p[3], Number(p[4])]);
  }
}
v4.sort((x, y) => x[0] - y[0]);
const merged = [];
for (const [s, n] of v4) { const l = merged[merged.length - 1]; if (l && l[0] + l[1] >= s) l[1] = Math.max(l[1], s + n - l[0]); else merged.push([s, n]); }
const date = new Date().toISOString().slice(0, 10);
writeFileSync("src/lib/geo/co-ip-data.ts", `// Generado por scripts/gen-co-ip.mjs el ${date} (fuente: LACNIC/RIPE delegated stats). No editar a mano.
// IPv4: [inicio, cantidad]. IPv6: [prefijo, longitud].
export const CO_V4: readonly (readonly [number, number])[] = ${JSON.stringify(merged)};
export const CO_V6: readonly (readonly [string, number])[] = ${JSON.stringify(v6)};
`);
console.log("ipv4", merged.length, "ipv6", v6.length);
