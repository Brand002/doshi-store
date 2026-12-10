// Subida de archivos como TEXTO (base64) en vez de binario.
// Motivo: el firewall de Cloudflare (delante de Render) a veces bloquea con 403 un envío porque los bytes de una
// foto se parecen por casualidad a un "ataque". En base64 solo hay letras, números, + y /, así que eso no pasa.
// Formato del campo: "b64,<tipo>,<datos>"  (el servidor lo lee con readUpload de upload-server.ts)

export async function fileToField(blob: Blob, type?: string): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `b64,${type || blob.type || "application/octet-stream"},${btoa(bin)}`;
}

/** Copia del formulario con cada archivo convertido a texto (los campos de archivo vacíos se quitan) */
export async function encodeFormFiles(fd: FormData): Promise<FormData> {
  const out = new FormData();
  for (const [k, v] of fd.entries()) {
    if (typeof v === "string") out.append(k, v);
    else if (v.size > 0) out.append(k, await fileToField(v));
  }
  return out;
}
