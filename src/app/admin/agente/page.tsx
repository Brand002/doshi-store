import { requireAdmin } from "@/lib/auth";
import { AgentTabs } from "./tabs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Agente publicitario" };

export default async function AgentePage() {
  await requireAdmin();
  const configured = Boolean(process.env.GEMINI_API_KEY);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-doshi-950">📣 Agente publicitario</h1>
        <p className="text-sm text-gray-500">Un equipo de IA (gratis, con Gemini) que conoce tus productos y ventas: posts, calendario, promociones, cupones, imágenes y análisis.</p>
      </div>
      {!configured && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Falta la clave <b>GEMINI_API_KEY</b> en Vercel para que el agente funcione.</p>}
      <AgentTabs />
    </div>
  );
}
