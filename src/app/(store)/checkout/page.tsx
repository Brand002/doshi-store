import { requireUser } from "@/lib/auth";
import { CheckoutForm } from "./checkout-form";
import { isDemoPayments, wompiPublicKey } from "@/lib/wompi";
import { LEGAL_VERSION } from "@/lib/site";
import { transferActive } from "@/lib/transfer";

export const metadata = { title: "Finalizar compra" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  return (
    <CheckoutForm
      user={user}
      shippingCost={Number(process.env.SHIPPING_COST ?? 12000)}
      freeFrom={Number(process.env.FREE_SHIPPING_FROM ?? 0)}
      wompiConfigured={!!wompiPublicKey() && !wompiPublicKey().includes("XXXX")}
      demo={isDemoPayments()}
      transfer={await transferActive()}
      needsConsent={!user.privacyAcceptedAt || !user.termsAcceptedAt || user.legalVersion !== LEGAL_VERSION}
    />
  );
}
