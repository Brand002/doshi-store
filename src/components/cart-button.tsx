"use client";
import Link from "next/link";
import { useCart } from "./cart-context";
import { useSessionUser } from "./auth-context";
import { CartIcon } from "./icons";

export function CartButton() {
  const { count } = useCart();
  const user = useSessionUser();
  return (
    <Link href={user ? "/carrito" : "/login?next=%2Fcarrito&motivo=compra"} className="btn-primary relative" aria-label="Carrito">
      <CartIcon /> <span className="hidden sm:inline">Carrito</span>
      {user && count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-pink-500 px-1 text-[11px] font-black text-white">{count}</span>
      )}
    </Link>
  );
}
