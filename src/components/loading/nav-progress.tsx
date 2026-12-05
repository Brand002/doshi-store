"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const SLOW_MS = 4000; // si la página tarda más que esto, se avisa que el internet está lento
const GIVE_UP_MS = 20000;

/**
 * Barra de progreso arriba al navegar + aviso de internet lento + aviso de sin conexión.
 * Se monta una sola vez en el layout principal (tienda y admin).
 */
export function NavProgress() {
  const pathname = usePathname();
  const params = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(false);
  const [slow, setSlow] = useState(false);
  const [online, setOnline] = useState(true);
  const [backOnline, setBackOnline] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const trickle = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAll = () => { timers.current.forEach(clearTimeout); timers.current = []; if (trickle.current) clearInterval(trickle.current); trickle.current = null; };

  const finish = () => {
    if (!trickle.current && !timers.current.length) return;
    clearAll();
    setSlow(false);
    setProgress(100);
    timers.current.push(setTimeout(() => { setActive(false); setProgress(0); timers.current = []; }, 350));
  };

  const start = () => {
    clearAll();
    setActive(true); setSlow(false); setProgress(8);
    // Avanza rápido al inicio y cada vez más lento (nunca llega solo al 100 %)
    trickle.current = setInterval(() => setProgress((p) => (p < 90 ? p + (90 - p) * 0.08 : p)), 200);
    timers.current.push(setTimeout(() => setSlow(true), SLOW_MS));
    timers.current.push(setTimeout(finish, GIVE_UP_MS));
  };

  // Cuando la nueva página llega, la barra se completa
  useEffect(() => { finish(); }, [pathname, params]); // eslint-disable-line react-hooks/exhaustive-deps

  // Empieza al tocar un enlace interno
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // mismo lugar (o solo #ancla)
      start();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Conexión a internet
  useEffect(() => {
    setOnline(navigator.onLine);
    let t: ReturnType<typeof setTimeout>;
    const off = () => { setOnline(false); setBackOnline(false); };
    const on = () => { setOnline(true); setBackOnline(true); clearTimeout(t); t = setTimeout(() => setBackOnline(false), 2500); };
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => { window.removeEventListener("offline", off); window.removeEventListener("online", on); clearTimeout(t); };
  }, []);

  useEffect(() => () => clearAll(), []);

  const banner = !online || backOnline;
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed print:hidden inset-x-0 top-0 z-[90] h-[3px]">
        <div className="h-full rounded-r-full bg-gradient-to-r from-doshi-400 via-doshi-600 to-pink-400 shadow-[0_0_10px_rgba(160,107,255,.8)]"
          style={{ width: `${progress}%`, opacity: active ? 1 : 0, transition: `width ${progress === 100 ? 200 : 400}ms ease, opacity 300ms ease ${progress === 100 ? "150ms" : "0ms"}` }} />
      </div>

      <div role="status" aria-live="assertive"
        className={`fixed print:hidden left-1/2 top-3 z-[90] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-bold text-white shadow-2xl transition-[transform,opacity] duration-500 ${banner ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-[150%] opacity-0"} ${online ? "bg-emerald-600" : "bg-doshi-950"}`}>
        {online ? (
          <>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12.6a10 10 0 0 1 14 0M8.5 16.1a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 20 0M12 20h.01" /></svg>
            ¡De nuevo en línea!
          </>
        ) : (
          <>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 8.8a15 15 0 0 1 4.2-2.6M10 5.2A15 15 0 0 1 22 8.8M5 12.9a10 10 0 0 1 5.2-2.7M16.8 11a10 10 0 0 1 2.2 1.9M8.5 16.4a5 5 0 0 1 7 0M12 20h.01M2 2l20 20" /></svg>
            <span>Sin conexión a internet. Revisa tu wifi o datos.</span>
            <button type="button" onClick={() => location.reload()} className="shrink-0 rounded-lg bg-white/20 px-2 py-1 text-xs hover:bg-white/30">Reintentar</button>
          </>
        )}
      </div>

      <div role="status" aria-live="polite"
        className={`fixed print:hidden bottom-24 left-1/2 z-[85] flex w-max max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-doshi-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-doshi-900 shadow-lg transition-all duration-300 dark:bg-[#18122a] dark:text-doshi-100 sm:bottom-6 ${slow && online ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}>
        <span className="h-4 w-4 animate-spin rounded-full border-[2.5px] border-doshi-200 border-t-doshi-600" />
        Tu internet está lento, seguimos cargando…
      </div>
    </>
  );
}
