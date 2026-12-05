"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { resetAction, type ResetState } from "@/app/actions/password-reset";
import { PasswordInput } from "@/components/forms/password-input";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { DoshiMark } from "@/components/logo";

export function ResetForm() {
  // El paso y el correo los decide la última respuesta del servidor
  const [last, action] = useFormState<ResetState, FormData>(resetAction, undefined);
  const [email, setEmail] = useState("");
  const [goBack, setGoBack] = useState(false);
  const step = goBack ? "email" : (last?.step ?? "email");
  useEffect(() => { if (last?.email) setEmail(last.email); setGoBack(false); }, [last]);

  // Espera de 60 s antes de poder pedir otro código (cada vez que se envía uno)
  const [wait, setWait] = useState(0);
  useEffect(() => { if (last?.info) setWait(60); }, [last]);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-4 p-8">
        <div className="flex flex-col items-center gap-2 text-center">
          <DoshiMark className="h-16 w-16" />
          <h1 className="text-2xl font-black text-doshi-950">{step === "email" ? "¿Olvidaste tu contraseña?" : "Crea tu nueva contraseña"}</h1>
          <p className="text-sm text-gray-500">
            {step === "email" ? "Escribe el correo de tu cuenta y te enviaremos un código de 6 dígitos." : <>Escribe el código que enviamos a <b className="text-gray-700">{email}</b>.</>}
          </p>
        </div>

        {step === "email" ? (
          <form action={action} className="space-y-4">
            <input type="hidden" name="op" value="request" />
            <div><label className="label" htmlFor="email">Correo</label>
              <input id="email" name="email" type="email" required maxLength={200} className="input" autoComplete="email" defaultValue={email} autoFocus /></div>
            <FormMessage state={last?.step === "email" ? { error: last.error } : undefined} />
            <SubmitButton pendingText="Enviando…">Enviarme el código</SubmitButton>
          </form>
        ) : (
          <>
            {last?.info && !last.error && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{last.info}</p>}
            <form action={action} className="space-y-4">
              <input type="hidden" name="op" value="confirm" />
              <input type="hidden" name="email" value={email} />
              <div><label className="label" htmlFor="code">Código</label>
                <input id="code" name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="000000" autoFocus
                  className="input text-center font-mono text-2xl tracking-[0.5em]" onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6); }} /></div>
              <div><label className="label" htmlFor="password">Nueva contraseña</label>
                <PasswordInput id="password" name="password" required minLength={8} maxLength={72} className="input" autoComplete="new-password" /></div>
              <div><label className="label" htmlFor="confirm">Repite la nueva contraseña</label>
                <PasswordInput id="confirm" name="confirm" required minLength={8} maxLength={72} className="input" autoComplete="new-password" /></div>
              <FormMessage state={last?.error ? { error: last.error } : undefined} />
              <SubmitButton pendingText="Guardando…">Cambiar contraseña</SubmitButton>
            </form>
            <form action={action} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <input type="hidden" name="email" value={email} />
              <input type="hidden" name="op" value="request" />
              <input type="hidden" name="resend" value="1" />
              <button type="button" onClick={() => setGoBack(true)} className="font-semibold text-gray-500 hover:text-doshi-700">← Cambiar correo</button>
              <button type="submit" disabled={wait > 0} className="font-bold text-doshi-700 disabled:font-semibold disabled:text-gray-400">
                {wait > 0 ? `Reenviar código en ${wait} s` : "Reenviar código"}
              </button>
            </form>
          </>
        )}
        <p className="text-center text-sm text-gray-500">¿La recordaste? <Link href="/login" className="font-bold text-doshi-700">Inicia sesión</Link></p>
      </div>
    </div>
  );
}
