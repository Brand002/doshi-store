// Mascota Doshi: blob/gato morado (diseño original)
export function DoshiMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M14 22 L18 8 L27 17 Q32 15 37 17 L46 8 L50 22 Q58 32 54 44 Q48 58 32 58 Q16 58 10 44 Q6 32 14 22Z" fill="#8540f5" />
      <path d="M18 12 L20.5 19 L24 16Z M46 12 L43.5 19 L40 16Z" fill="#d9c6ff" />
      <ellipse cx="24" cy="36" rx="3.6" ry="4.4" fill="#240a4d" />
      <ellipse cx="40" cy="36" rx="3.6" ry="4.4" fill="#240a4d" />
      <circle cx="25.2" cy="34.4" r="1.3" fill="#fff" />
      <circle cx="41.2" cy="34.4" r="1.3" fill="#fff" />
      <ellipse cx="18" cy="44" rx="3.5" ry="2" fill="#f9a8d4" opacity=".8" />
      <ellipse cx="46" cy="44" rx="3.5" ry="2" fill="#f9a8d4" opacity=".8" />
      <path d="M29 43 Q32 46 35 43" stroke="#240a4d" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <DoshiMark />
      <span className="text-xl font-black tracking-tight text-doshi-900">Doshi<span className="text-doshi-500">Store</span></span>
    </span>
  );
}
