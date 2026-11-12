"use client";
import { useEffect, useState } from "react";

/* ─────────────── App instalable + notificaciones del administrador ─────────────── */

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const g = globalThis as unknown as { __bip?: BIPEvent | null };

/** Registra el service worker (necesario para instalar la app y recibir notificaciones). Va en el layout del admin. */
export function RegisterAdminSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    const onBip = (e: Event) => { e.preventDefault(); g.__bip = e as BIPEvent; window.dispatchEvent(new Event("doshi:installable")); };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);
  return null;
}

function b64ToUint8(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type PushState = "loading" | "unsupported" | "denied" | "off" | "on";

/** Tarjeta "App y notificaciones" del Resumen del admin */
export function AdminAppPanel() {
  const [push, setPush] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [installable, setInstallable] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || document.referrer.startsWith("android-app://"));
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setInstallable(Boolean(g.__bip));
    const f = () => setInstallable(true);
    window.addEventListener("doshi:installable", f);
    window.addEventListener("appinstalled", () => { g.__bip = null; setInstallable(false); setStandalone(true); });

    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setPush("unsupported");
      if (Notification.permission === "denied") return setPush("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return setPush("off");
      const r = await fetch(`/api/push?endpoint=${encodeURIComponent(sub.endpoint)}`).then((x) => x.json()).catch(() => ({}));
      setPush(r.subscribed ? "on" : "off");
    })().catch(() => setPush("unsupported"));
    return () => window.removeEventListener("doshi:installable", f);
  }, []);

  async function install() {
    const e = g.__bip;
    if (!e) return;
    await e.prompt();
    await e.userChoice.catch(() => null);
    g.__bip = null;
    setInstallable(false);
  }

  async function enable() {
    setBusy(true); setMsg(null);
    let step = "permiso";
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setPush(perm === "denied" ? "denied" : "off"); return; }
      step = "servidor";
      const kr = await fetch("/api/push", { cache: "no-store" });
      if (!kr.ok) throw new Error(`El servidor respondió ${kr.status}`);
      const { publicKey } = await kr.json();
      step = "servicio";
      const reg = await Promise.race([
        navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(() => navigator.serviceWorker.ready),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error("El servicio de la app no arrancó")), 10000)),
      ]);
      step = "suscripción";
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(publicKey) });
      step = "guardar";
      const res = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "subscribe", subscription: sub.toJSON() }) });
      if (!res.ok) throw new Error(`El servidor respondió ${res.status}`);
      setPush("on");
      await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "test" }) });
      setMsg("Listo ✔ Te enviamos una notificación de prueba.");
    } catch (e) {
      const brave = Boolean((navigator as unknown as { brave?: unknown }).brave);
      const detail = e instanceof Error ? e.message : String(e);
      setMsg(
        brave && step === "suscripción"
          ? "Brave bloquea las notificaciones push. Ve a brave://settings/privacy, activa “Usar los servicios de Google para mensajes push”, reinicia Brave e inténtalo de nuevo (o usa Chrome / la app)."
          : `No se pudieron activar (paso: ${step}). ${detail}`,
      );
    } finally { setBusy(false); }
  }

  async function disable() {
    setBusy(true); setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "unsubscribe", subscription: sub.toJSON() }) });
        await sub.unsubscribe();
      }
      setPush("off");
    } finally { setBusy(false); }
  }

  async function test() {
    setBusy(true); setMsg(null);
    const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "test" }) }).then((x) => x.json()).catch(() => ({}));
    setMsg(r.ok ? "Notificación de prueba enviada ✔" : "No se pudo enviar. Desactiva y vuelve a activar.");
    setBusy(false);
  }

  return (
    <section className="card flex flex-col gap-4 p-5 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="h-14 w-14 shrink-0 rounded-2xl" />
        <div className="min-w-0">
          <h2 className="font-black text-doshi-950">📱 App Doshi Admin y notificaciones</h2>
          <p className="text-sm text-gray-500">
            {push === "on" ? "Este dispositivo recibe avisos de pedidos pagados y clientes que piden un asesor."
              : push === "denied" ? "Bloqueaste las notificaciones. Actívalas en los ajustes del navegador/app para este sitio."
              : push === "unsupported" ? (ios && !standalone ? "En iPhone: primero instala la app (Compartir → Agregar a inicio) y ábrela desde el ícono." : "Este navegador no permite notificaciones.")
              : "Recibe en el celular un aviso cuando llegue un pedido pagado o un cliente pida un asesor."}
          </p>
          {msg && <p className={`mt-1 text-xs font-semibold ${msg.startsWith("Listo") || msg.includes("enviada") ? "text-emerald-700" : "text-red-600"}`}>{msg}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {installable && !standalone && <button type="button" onClick={install} className="btn-secondary">⬇️ Instalar app</button>}
        {push === "off" && <button type="button" disabled={busy} onClick={enable} className="btn-primary">🔔 Activar notificaciones</button>}
        {push === "on" && (
          <>
            <button type="button" disabled={busy} onClick={test} className="btn-secondary">Probar</button>
            <button type="button" disabled={busy} onClick={disable} className="btn-ghost">Desactivar</button>
          </>
        )}
      </div>
    </section>
  );
}
