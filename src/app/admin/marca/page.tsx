import { requireAdmin } from "@/lib/auth";
import { getBrand } from "@/lib/brand";
import { BrandForm } from "./brand-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Logo de la tienda" };

export default async function BrandPage() {
  await requireAdmin();
  const b = await getBrand();
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-doshi-950">🎨 Logo de la tienda</h1>
        <p className="text-sm text-gray-500">Puedes poner uno para el modo claro y otro para el oscuro. Se actualiza en el encabezado, el menú, el chat, el ícono de la pestaña y los comprobantes PDF.</p>
      </div>
      <BrandForm current={{ src: b.src, srcDark: b.srcDark, mode: b.mode }} />
    </div>
  );
}
