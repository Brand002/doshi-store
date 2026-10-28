import { LoginForm } from "./login-form";
export const metadata = { title: "Ingresar" };
export default function LoginPage({ searchParams }: { searchParams: { next?: string; motivo?: string } }) {
  return <LoginForm next={searchParams.next ?? "/"} compra={searchParams.motivo === "compra"} />;
}
