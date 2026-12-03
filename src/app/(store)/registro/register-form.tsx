"use client";
import { PasswordInput } from "@/components/forms/password-input";
import Link from "next/link";
import { useFormState } from "react-dom";
import { registerAction } from "@/app/actions/auth";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { ProfileFields } from "@/components/forms/profile-fields";
import { ConsentFields } from "@/components/forms/consent-fields";

export function RegisterForm({ next }: { next: string }) {
  const [state, action] = useFormState(registerAction, undefined);
  return (
    <div className="mx-auto max-w-2xl">
      <form action={action} className="card space-y-6 p-8">
        <div>
          <h1 className="text-2xl font-black text-doshi-950">Crea tu cuenta</h1>
          <p className="text-sm text-gray-500">Usaremos estos datos para tus envíos y facturación.</p>
        </div>
        <input type="hidden" name="next" value={next} />
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Correo</label><input name="email" type="email" required className="input" autoComplete="email" /></div>
          <div><label className="label">Contraseña</label><PasswordInput name="password" minLength={8} required className="input" autoComplete="new-password" /></div>
          <div><label className="label">Confirmar contraseña</label><PasswordInput name="confirm" minLength={8} required className="input" autoComplete="new-password" /></div>
        </fieldset>
        <hr className="border-doshi-100" />
        <ProfileFields />
        <ConsentFields />
        <FormMessage state={state} />
        <SubmitButton>Crear cuenta</SubmitButton>
        <p className="text-center text-sm text-gray-500">¿Ya tienes cuenta? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-bold text-doshi-700">Ingresa</Link></p>
      </form>
    </div>
  );
}
