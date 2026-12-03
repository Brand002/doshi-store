/** Pantalla de carga con Doshi saltando (cuenta, carrito, checkout, admin) */
export function DoshiLoader({ title = "Cargando", subtitle = "Doshi está buscando tus cosas", className = "min-h-[50vh]" }: { title?: string; subtitle?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center text-center ${className}`}>
      <svg viewBox="0 0 64 64" className="doshi-bounce h-20 w-20" aria-hidden>
        <path d="M14 22 L18 8 L27 17 Q32 15 37 17 L46 8 L50 22 Q58 32 54 44 Q48 58 32 58 Q16 58 10 44 Q6 32 14 22Z" fill="#8540f5" />
        <path d="M18 12 L20.5 19 L24 16Z M46 12 L43.5 19 L40 16Z" fill="#d9c6ff" />
        <g className="doshi-blink">
          <ellipse cx="24" cy="36" rx="3.6" ry="4.4" fill="#240a4d" />
          <ellipse cx="40" cy="36" rx="3.6" ry="4.4" fill="#240a4d" />
          <circle cx="25.2" cy="34.4" r="1.3" fill="#fff" />
          <circle cx="41.2" cy="34.4" r="1.3" fill="#fff" />
        </g>
        <ellipse cx="18" cy="44" rx="3.5" ry="2" fill="#f9a8d4" opacity=".8" />
        <ellipse cx="46" cy="44" rx="3.5" ry="2" fill="#f9a8d4" opacity=".8" />
        <path d="M29 43 Q32 46 35 43" stroke="#240a4d" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
      <div className="doshi-shadow mt-1 h-2 w-14 rounded-[50%] bg-doshi-900/20" />
      <p className="mt-3 font-black text-doshi-800">{title}<span className="loading-dots"><span>.</span><span>.</span><span>.</span></span></p>
      {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
    </div>
  );
}
