"use client";
import { PasswordInput } from "@/components/forms/password-input";
import { useFormState } from "react-dom";
import { updateProfileAction, changePasswordAction } from "@/app/actions/auth";
import { ProfileFields } from "@/components/forms/profile-fields";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";

export function ProfileForm({ user }: { user: Parameters<typeof ProfileFields>[0]["u"] }) {
  const [state, action] = useFormState(updateProfileAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <ProfileFields u={user} />
      <FormMessage state={state} />
      <SubmitButton>Guardar datos</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useFormState(changePasswordAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <PasswordInput name="current" placeholder="Contraseña actual" required className="input" autoComplete="current-password" />
      <PasswordInput name="password" placeholder="Nueva contraseña (mín. 8)" minLength={8} required className="input" autoComplete="new-password" />
      <FormMessage state={state} />
      <SubmitButton className="btn-secondary w-full">Actualizar contraseña</SubmitButton>
    </form>
  );
}
