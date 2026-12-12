// Reduce y comprime imágenes EN EL NAVEGADOR antes de subirlas, para poder subir fotos de cualquier peso
// (las de celular pesan 5–12 MB). Mantiene la transparencia (PNG) cuando la imagen la tiene, respeta la rotación
// de la foto y nunca devuelve algo más pesado que el original. Los GIF y PDF no se tocan.

export type CompressOpts = { maxSide?: number; quality?: number };

async function decode(file: Blob): Promise<{ w: number; h: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    return { w: bmp.width, h: bmp.height, draw: (c, w, h) => c.drawImage(bmp, 0, 0, w, h), close: () => bmp.close() };
  } catch {
    // Navegadores viejos: se carga como <img>
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    return { w: img.naturalWidth, h: img.naturalHeight, draw: (c, w, h) => c.drawImage(img, 0, 0, w, h), close: () => URL.revokeObjectURL(url) };
  }
}

function hasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  const step = Math.max(4, Math.floor(d.length / 4 / 40000) * 4); // revisa unos 40.000 píxeles
  for (let i = 3; i < d.length; i += step) if (d[i] < 250) return true;
  return false;
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob | null>((res) => c.toBlob(res, type, q));

/** Devuelve la imagen lista para subir (JPG, o PNG si tiene transparencia), con el lado mayor ≤ maxSide */
export async function compressImage(file: Blob, { maxSide = 2400, quality = 0.85 }: CompressOpts = {}): Promise<Blob> {
  const type = file.type || "";
  if (!type.startsWith("image/") || type === "image/gif" || type === "image/svg+xml") return file;
  let src;
  try { src = await decode(file); } catch { return file; }
  try {
    const k = Math.min(1, maxSide / Math.max(src.w, src.h));
    const w = Math.max(1, Math.round(src.w * k)), h = Math.max(1, Math.round(src.h * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = "high";
    src.draw(ctx, w, h);
    const alpha = type !== "image/jpeg" && hasTransparency(ctx, w, h);
    let out: Blob | null;
    if (alpha) {
      out = await toBlob(c, "image/png");
    } else {
      // Sin transparencia: JPG sobre fondo blanco (por si el PNG tenía bordes semitransparentes)
      const j = document.createElement("canvas"); j.width = w; j.height = h;
      const jc = j.getContext("2d")!; jc.fillStyle = "#fff"; jc.fillRect(0, 0, w, h); jc.drawImage(c, 0, 0);
      out = await toBlob(j, "image/jpeg", quality);
    }
    if (!out) return file;
    // Si ya era liviana y no hubo que reducirla, se deja la original
    return out.size < file.size || k < 1 ? out : file;
  } finally { src.close(); }
}

/** Texto corto con el peso, para mostrar al usuario */
export const mb = (bytes: number) => `${(bytes / 1048576).toFixed(1).replace(".", ",")} MB`;
