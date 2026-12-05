import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ResetForm } from "./reset-form";

export const metadata = { title: "Recuperar contraseña" };
export const dynamic = "force-dynamic";

export default async function ResetPage() {
  if (await getSession()) redirect("/cuenta");
  return <ResetForm />;
}
