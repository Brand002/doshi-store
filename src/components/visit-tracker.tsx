"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Avisa al servidor cada página vista (estadísticas anónimas del Resumen). No bloquea nada si falla. */
export function trackEvent(path: string, kind: "page" | "cart" = "page") {
  try {
    const data = JSON.stringify({ path, kind });
    if (navigator.sendBeacon?.("/api/track", new Blob([data], { type: "text/plain" }))) return;
    fetch("/api/track", { method: "POST", body: data, keepalive: true, credentials: "same-origin" }).catch(() => {});
  } catch { /* nada */ }
}

export function VisitTracker() {
  const path = usePathname();
  useEffect(() => { if (path) trackEvent(path); }, [path]);
  return null;
}
