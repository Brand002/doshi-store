"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { deleteOrderAction, quickStatusAction } from "@/app/actions/admin";
import { STATUS_LABEL } from "@/lib/utils";

const STATUS_ICON: Record<string, string> = {
  PENDING_PAYMENT: "⏳", PAYMENT_REVIEW: "🧾", PAID: "💳", PREPARING: "📦", SHIPPED: "🚚", DELIVERED: "✅", CANCELLED: "🚫",
};

/** Menú desplegable para gestionar un pedido: cambiar estado, cancelar o eliminar. */
export function OrderMenu({ id, reference, status, showDetail = true, redirectOnDelete = false }: {
  id: string; reference: string; status: string; showDetail?: boolean; redirectOnDelete?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const place = () => {
    if (!btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const width = 256, height = 420;
    const up = r.bottom + height > window.innerHeight && r.top > height;
    setPos({ top: up ? r.top - 8 : r.bottom + 8, left: Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8)), up });
  };
  const toggle = () => {
    if (!open) place();
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (menu.current?.contains(e.target as Node) || btn.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onScroll = () => place(); // el menú sigue al botón si se hace scroll
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-doshi-50";

  return (
    <>
      <button ref={btn} type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open}
        className="btn-secondary whitespace-nowrap px-3 py-1.5 text-xs">
        Gestionar ▾
      </button>
      {open && createPortal(
        <div ref={menu} role="menu"
          style={{ position: "fixed", left: pos.left, top: pos.top, transform: pos.up ? "translateY(-100%)" : undefined }}
          className="z-[60] w-64 rounded-xl border border-doshi-100 bg-white p-1.5 text-gray-800 shadow-xl">
          <p className="truncate px-3 pb-1 pt-1.5 text-xs font-bold text-gray-500">{reference}</p>
          {showDetail && <Link href={`/admin/pedidos/${id}`} className={item} onClick={() => setOpen(false)}>🔎 Ver detalle / guía</Link>}

          <p className="px-3 pb-1 pt-2 text-[11px] font-black uppercase tracking-wider text-doshi-600">Cambiar estado</p>
          {Object.entries(STATUS_LABEL).filter(([s]) => s !== "CANCELLED").map(([s, label]) => (
            <form key={s} action={quickStatusAction} onSubmit={() => setOpen(false)}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value={s} />
              <button disabled={s === status} className={`${item} disabled:cursor-default disabled:bg-doshi-50 disabled:font-bold`}>
                {STATUS_ICON[s]} {label} {s === status && <span className="ml-auto text-xs text-doshi-600">actual</span>}
              </button>
            </form>
          ))}

          <hr className="my-1.5 border-gray-100" />
          {status !== "CANCELLED" && (
            <form action={quickStatusAction} onSubmit={(e) => {
              if (!confirm(`¿Cancelar el pedido ${reference}? Si ya estaba pagado, las unidades vuelven al inventario. Recuerda hacer el reembolso en Wompi si aplica.`)) e.preventDefault();
              else setOpen(false);
            }}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value="CANCELLED" />
              <button className={`${item} text-amber-700 hover:bg-amber-50`}>🚫 Cancelar pedido</button>
            </form>
          )}
          <form action={deleteOrderAction} onSubmit={(e) => {
            if (!confirm(`¿ELIMINAR por completo el pedido ${reference}? Se borrará con todos sus datos y no se puede deshacer.`)) e.preventDefault();
            else setOpen(false);
          }}>
            <input type="hidden" name="id" value={id} />
            {redirectOnDelete && <input type="hidden" name="redirect" value="1" />}
            <button className={`${item} font-semibold text-red-600 hover:bg-red-50`}>🗑️ Eliminar pedido</button>
          </form>
        </div>,
        document.body,
      )}
    </>
  );
}
