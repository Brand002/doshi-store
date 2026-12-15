/**
 * Texto con formato para los textos del banner: cada línea es una lista de "trozos" con su propio estilo
 * (color, tipografía, tamaño, negrilla, cursiva, subrayado). Se guarda como datos (no HTML), así nunca se
 * puede colar código en la tienda. Lo usan el editor del admin y el banner de la tienda.
 */
export const FONTS = [
  { key: "nunito", label: "Nunito (la de la tienda)", family: "Nunito", g: "Nunito:ital,wght@0,400;0,700;0,800;0,900;1,400;1,800" },
  { key: "fredoka", label: "Fredoka (redondita)", family: "Fredoka", g: "Fredoka:wght@400;600;700" },
  { key: "baloo", label: "Baloo 2 (gordita)", family: "Baloo 2", g: "Baloo+2:wght@400;700;800" },
  { key: "mochiy", label: "Mochiy Pop One (kawaii)", family: "Mochiy Pop One", g: "Mochiy+Pop+One" },
  { key: "poppins", label: "Poppins (moderna)", family: "Poppins", g: "Poppins:ital,wght@0,400;0,700;0,900;1,400;1,700" },
  { key: "comfortaa", label: "Comfortaa (suave)", family: "Comfortaa", g: "Comfortaa:wght@400;700" },
  { key: "righteous", label: "Righteous (retro)", family: "Righteous", g: "Righteous" },
  { key: "bungee", label: "Bungee (letrero)", family: "Bungee", g: "Bungee" },
  { key: "bebas", label: "Bebas Neue (alta)", family: "Bebas Neue", g: "Bebas+Neue" },
  { key: "pressstart", label: "Press Start 2P (pixel)", family: "Press Start 2P", g: "Press+Start+2P" },
  { key: "silkscreen", label: "Silkscreen (pixel suave)", family: "Silkscreen", g: "Silkscreen:wght@400;700" },
  { key: "pacifico", label: "Pacifico (cursiva)", family: "Pacifico", g: "Pacifico" },
  { key: "lobster", label: "Lobster (cursiva gruesa)", family: "Lobster", g: "Lobster" },
  { key: "caveat", label: "Caveat (a mano)", family: "Caveat", g: "Caveat:wght@400;700" },
  { key: "marker", label: "Permanent Marker (marcador)", family: "Permanent Marker", g: "Permanent+Marker" },
] as const;
export type FontKey = (typeof FONTS)[number]["key"];
export const fontCss = (k?: string) => { const f = FONTS.find((x) => x.key === k); return f ? `'${f.family}', ${k === "pacifico" || k === "lobster" || k === "caveat" ? "cursive" : "sans-serif"}` : undefined; };

/** Tamaños (relativos al tamaño normal de ese texto) */
export const SIZES = [0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5, 3] as const;

export type Run = { t: string; c?: string; f?: FontKey; s?: number; b?: boolean; i?: boolean; u?: boolean };
export type RichLines = Run[][];
export type RichField = "heroKicker" | "heroTitle" | "heroText";
export const RICH_FIELDS: { key: RichField; label: string; max: number; multiline: boolean }[] = [
  { key: "heroKicker", label: "Portada · texto pequeño de arriba", max: 60, multiline: false },
  { key: "heroTitle", label: "Portada · título", max: 80, multiline: true },
  { key: "heroText", label: "Portada · descripción", max: 300, multiline: true },
];

const HEX = /^#[0-9a-f]{6}$/i;

/** Valida y limpia (nunca confía en lo que llega del navegador). null = sin formato */
export function sanitizeRich(v: unknown, maxChars: number): RichLines | null {
  if (!Array.isArray(v)) return null;
  let left = maxChars;
  const lines: RichLines = [];
  for (const line of v.slice(0, 8)) {
    if (!Array.isArray(line)) continue;
    const out: Run[] = [];
    for (const r of line.slice(0, 80)) {
      if (!r || typeof r !== "object" || typeof (r as Run).t !== "string") continue;
      const x = r as Run;
      const t = x.t.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, Math.max(0, left));
      if (!t) continue;
      left -= t.length;
      const run: Run = { t };
      if (typeof x.c === "string" && HEX.test(x.c)) run.c = x.c.toLowerCase();
      if (FONTS.some((f) => f.key === x.f)) run.f = x.f;
      if (typeof x.s === "number" && Number.isFinite(x.s) && Math.abs(x.s - 1) > 0.01) run.s = Math.min(3, Math.max(0.5, Math.round(x.s * 100) / 100));
      if (typeof x.b === "boolean") run.b = x.b;
      if (x.i === true) run.i = true;
      if (x.u === true) run.u = true;
      out.push(run);
    }
    lines.push(out);
  }
  while (lines.length && !lines[lines.length - 1].length) lines.pop();
  return lines.length ? lines : null;
}

export const richToPlain = (lines: RichLines | null | undefined) => (lines ?? []).map((l) => l.map((r) => r.t).join("")).join("\n");

export const plainToRich = (s: string): RichLines => s.split("\n").map((l) => (l ? [{ t: l }] : []));

/** Parámetro de Google Fonts para las tipografías usadas (para cargar solo esas) */
export function fontsHref(rich: Partial<Record<RichField, RichLines | null>> | undefined, all = false) {
  const used = new Set<string>();
  if (all) FONTS.forEach((f) => used.add(f.key));
  else for (const lines of Object.values(rich ?? {})) for (const l of lines ?? []) for (const r of l) if (r.f && r.f !== "nunito") used.add(r.f);
  const fams = FONTS.filter((f) => used.has(f.key)).map((f) => `family=${f.g}`);
  return fams.length ? `https://fonts.googleapis.com/css2?${fams.join("&")}&display=swap` : null;
}
