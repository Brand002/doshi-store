import { requireUser } from "@/lib/auth";
import { CheckoutForm } from "./checkout-form";
import { isDemoPayments } from "@/lib/wompi";

export const metadata = { title: "Finalizar compra" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  return (
    <CheckoutForm
      user={user}
      shippingCost={Number(process.env.SHIPPING_COST ?? 12000)}
      freeFrom={Number(process.env.FREE_SHIPPING_FROM ?? 0)}
      wompiConfigured={!!process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY && !process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY.includes("XXXX")}
      demo={isDemoPayments()}
    />
  );
}
