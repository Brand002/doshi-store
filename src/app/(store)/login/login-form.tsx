"use client";
import Link from "next/link";
import { useFormState } from "react-dom";
import { loginAction } from "@/app/actions/auth";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { DoshiMark } from "@/components/logo";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useFormState(loginAction, undefined);
  return (
    <div className="mx-auto max-w-md">
      <form action={action} className="card space-y-4 p-8">
        <div className="flex flex-col items-center gap-2 text-center">
          <DoshiMark className="h-16 w-16" />
          <h1 className="text-2xl font-black text-doshi-950">¡Hola de nuevo!</h1>
          <p className="text-sm text-gray-500">Ingresa para comprar y ver tus pedidos</p>
        </div>
        <input type="hidden" name="next" value={next} />
        <div><label className="label">Correo</label><input name="email" type="email" required className="input" autoComplete="email" /></div>
        <div><label className="label">Contraseña</label><input name="password" type="password" required className="input" autoComplete="current-password" /></div>
        <FormMessage state={state} />
        <SubmitButton>Ingresar</SubmitButton>
        <p className="text-center text-sm text-gray-500">¿No tienes cuenta? <Link href={`/registro?next=${encodeURIComponent(next)}`} className="font-bold text-doshi-700">Regístrate</Link></p>
      </form>
    </div>
  );
}
