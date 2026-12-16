/** Pantalla de carga con Doshi saltando (cuenta, carrito, checkout, admin) */
export function DoshiLoader({ title = "Cargando", subtitle = "Doshi está buscando tus cosas", className = "min-h-[50vh]" }: { title?: string; subtitle?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center text-center ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/doshi-sticker.png" alt="" aria-hidden width={88} height={110} className="doshi-bounce h-[110px] w-auto drop-shadow-[0_6px_10px_rgba(133,64,245,.35)]" />
      <div className="doshi-shadow mt-1 h-2 w-14 rounded-[50%] bg-doshi-900/20" />
      <p className="mt-3 font-black text-doshi-800">{title}<span className="loading-dots"><span>.</span><span>.</span><span>.</span></span></p>
      {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
    </div>
  );
}
