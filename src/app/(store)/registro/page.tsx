import { RegisterForm } from "./register-form";
export const metadata = { title: "Crear cuenta" };
export default function RegisterPage({ searchParams }: { searchParams: { next?: string } }) {
  return <RegisterForm next={searchParams.next ?? "/"} />;
}
