import "server-only";

/** Lee un archivo subido: como texto base64 ("b64,<tipo>,<datos>", ver upload-client.ts) o como archivo normal */
export async function readUpload(v: FormDataEntryValue | null): Promise<{ data: Buffer; type: string; size: number } | null> {
  if (v == null) return null;
  if (typeof v === "string") {
    if (!v.startsWith("b64,")) return null;
    const i = v.indexOf(",", 4);
    if (i < 0) return null;
    const data = Buffer.from(v.slice(i + 1), "base64");
    return data.length ? { data, type: v.slice(4, i).slice(0, 100), size: data.length } : null;
  }
  if (v.size === 0) return null;
  const data = Buffer.from(await v.arrayBuffer());
  return { data, type: v.type, size: data.length };
}
