// Se ejecuta una vez cuando arranca el servidor (también en cada arranque en frío de Vercel)
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.NEXT_PHASE?.includes("build")) {
    const { ensureSchema } = await import("./db/ensure-schema");
    await ensureSchema();
  }
}
