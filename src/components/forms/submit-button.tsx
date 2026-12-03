"use client";
import { useFormStatus } from "react-dom";
export function SubmitButton({ children, className = "btn-primary w-full", pendingText = "Procesando…" }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${className} ${pending ? "cursor-progress" : ""}`}>
      {pending ? <><Spinner />{pendingText}</> : children}
    </button>
  );
}

/** Ruedita que gira dentro de los botones mientras esperan */
export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80 ${className}`} />;
}

export function FormMessage({ state }: { state?: { error?: string; ok?: string } }) {
  if (state?.error) return <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{state.error}</p>;
  if (state?.ok) return <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">{state.ok}</p>;
  return null;
}
