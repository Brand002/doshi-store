import { CartView } from "./cart-view";
export const metadata = { title: "Carrito" };
export default function CartPage() {
  return <CartView shippingCost={Number(process.env.SHIPPING_COST ?? 12000)} freeFrom={Number(process.env.FREE_SHIPPING_FROM ?? 0)} byCity={Boolean(process.env.ENVIOCLICK_API_KEY)} />;
}
