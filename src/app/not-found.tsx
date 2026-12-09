import Link from "next/link";
import { BrandImage } from "@/components/logo";
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-center">
      <BrandImage place="pages" />
      <h1 className="text-2xl font-black text-doshi-950">Página no encontrada</h1>
      <Link href="/" className="btn-primary">Volver a la tienda</Link>
    </div>
  );
}
