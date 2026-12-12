"use client";
import { useEffect } from "react";

/** Al RECARGAR la página, empieza desde arriba. iPhone/Safari restaura la posición anterior y el banner
 *  quedaba a medias debajo del encabezado fijo. (Atrás/adelante y la navegación normal no se tocan.) */
export function ScrollTopOnReload() {
  useEffect(() => {
    const nav = performance.getEntriesByType?.("navigation")?.[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== "reload" || location.hash) return;
    const top = () => window.scrollTo(0, 0);
    top();
    const t1 = setTimeout(top, 60), t2 = setTimeout(top, 300);
    const stop = () => { clearTimeout(t1); clearTimeout(t2); };
    window.addEventListener("touchstart", stop, { once: true, passive: true });
    window.addEventListener("wheel", stop, { once: true, passive: true });
    return () => { stop(); window.removeEventListener("touchstart", stop); window.removeEventListener("wheel", stop); };
  }, []);
  return null;
}
