import { requireAdmin } from "@/lib/auth";
import { getBrandState } from "@/lib/brand";
import { AppearanceForm } from "./appearance-form";
import { fontsHref } from "@/lib/rich-text";

export const dynamic = "force-dynamic";
export const metadata = { title: "Apariencia de la tienda" };

export default async function AparienciaPage() {
  await requireAdmin();
  const b = await getBrandState();
  return (
    <div className="space-y-6">
      {/* Todas las tipografías, para el editor de textos del banner */}
      <link rel="stylesheet" href={fontsHref(undefined, true)!} />
      <div>
        <h1 className="text-2xl font-black text-doshi-950">🎨 Apariencia de la tienda</h1>
        <p className="text-sm text-gray-500">Logos (para modo claro y oscuro), dónde sale cada uno y de qué tamaño, y los textos principales. La vista previa cambia mientras editas; nada se publica hasta que guardes.</p>
      </div>
      <AppearanceForm initial={b} />
    </div>
  );
}
