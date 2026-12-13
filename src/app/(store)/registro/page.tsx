import Link from "next/link";
import { RegisterForm } from "./register-form";
import { clientIp } from "@/lib/security";
import { ONLY_CO_MSG, registrationAllowedFrom } from "@/lib/geo/colombia";
export const metadata = { title: "Crear cuenta" };
export const dynamic = "force-dynamic";
export default function RegisterPage({ searchParams }: { searchParams: { next?: string } }) {
  // La tienda se ve desde cualquier país, pero las cuentas solo se crean desde Colombia
  if (!registrationAllowedFrom(clientIp()))
    return (
      <div className="card mx-auto max-w-md space-y-3 p-8 text-center">
        <p className="text-4xl">🇨🇴</p>
        <h1 className="text-xl font-black text-doshi-950">Registro solo desde Colombia</h1>
        <p className="text-sm text-gray-600">{ONLY_CO_MSG}</p>
        <p className="text-sm text-gray-600">Puedes seguir viendo todos nuestros productos.</p>
        <div className="flex flex-col gap-2 pt-2">
          <Link href="/" className="btn-primary">Ver la tienda</Link>
          <Link href={`/login?next=${encodeURIComponent(searchParams.next ?? "/")}`} className="btn-ghost">Ya tengo cuenta: ingresar</Link>
        </div>
      </div>
    );
  return <RegisterForm next={searchParams.next ?? "/"} />;
}
