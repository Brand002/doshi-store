"use client";
import { useEffect, useState } from "react";

/* ─────────────── App instalable + notificaciones del administrador ─────────────── */

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const g = globalThis as unknown as { __bip?: BIPEvent | null };

/** Registra el service worker (necesario para instalar la app y recibir notificaciones). Va en el layout del admin. */
export function RegisterAdminSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).then((r) => r.update()).catch(() => {});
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
type Device = { id: string; current: boolean; userAgent: string | null; service: string; lastStatus: string | null; lastSentAt: string | null; lastAckAt: string | null; createdAt: string };

const when = (d: string | null) => d ? new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(d)) : "—";
function deviceName(ua: string | null) {
  if (!ua) return "Dispositivo";
  const os = /android/i.test(ua) ? "Android" : /iphone|ipad/i.test(ua) ? "iPhone" : /windows/i.test(ua) ? "Windows" : /mac os/i.test(ua) ? "Mac" : "Otro";
  const br = /edg\//i.test(ua) ? "Edge" : /opr\//i.test(ua) ? "Opera" : /chrome|crios/i.test(ua) ? "Chrome / app" : /firefox/i.test(ua) ? "Firefox" : /safari/i.test(ua) ? "Safari" : "Navegador";
  return `${os} · ${br}`;
}

/** Tarjeta "App y notificaciones" del Resumen del admin */
export function AdminAppPanel() {
  const [push, setPush] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [installable, setInstallable] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [installed, setInstalled] = useState(false); // ya instalada en este equipo (abierta en el navegador)
  const [howTo, setHowTo] = useState(false);
  const [ios, setIos] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);

  async function refreshDevices(endpoint?: string) {
    const r = await fetch(`/api/push${endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : ""}`, { cache: "no-store" }).then((x) => x.json()).catch(() => ({}));
    if (Array.isArray(r.devices)) setDevices(r.devices);
    return r;
  }

  useEffect(() => {
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || document.referrer.startsWith("android-app://"));
    // ¿La app ya está instalada en este equipo? (Chrome, Edge y Brave en PC/Android)
    const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
    nav.getInstalledRelatedApps?.().then((apps) => setInstalled(apps.length > 0)).catch(() => {});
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
      const r = await refreshDevices(sub?.endpoint);
      if (!sub) return setPush("off");
      setPush(r.subscribed ? "on" : "off");
    })().catch(() => setPush("unsupported"));
    return () => window.removeEventListener("doshi:installable", f);
  }, []);

  async function install() {
    const e = g.__bip;
    if (!e) { setHowTo((v) => !v); return; } // el navegador no ofrece el botón automático: se muestran los pasos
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
      setTimeout(() => refreshDevices(sub!.endpoint), 4000);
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
      refreshDevices();
    } finally { setBusy(false); }
  }

  async function removeDevice(id: string) {
    await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "remove", id }) });
    refreshDevices();
  }

  async function test() {
    setBusy(true); setMsg(null);
    const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "test" }) }).then((x) => x.json()).catch(() => ({}));
    setMsg(r.ok ? "Notificación de prueba enviada ✔ Revisa la lista: “Recibida” confirma que llegó al dispositivo." : "No se pudo enviar. Desactiva y vuelve a activar.");
    setBusy(false);
    const sub = await navigator.serviceWorker.ready.then((g) => g.pushManager.getSubscription()).catch(() => null);
    setTimeout(() => refreshDevices(sub?.endpoint), 4000);
  }

  return (
    <section className="card p-5">
    <div className="flex flex-col gap-4 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="h-14 w-14 shrink-0 rounded-2xl" />
        <div className="min-w-0">
          <h2 className="font-black text-doshi-950">📱 App Doshi Admin y notificaciones</h2>
          <p className="text-sm text-gray-500">
            {push === "on" ? "Este dispositivo recibe avisos de pedidos nuevos, comprobantes de pago y mensajes de clientes."
              : push === "denied" ? "Bloqueaste las notificaciones. Actívalas en los ajustes del navegador/app para este sitio."
              : push === "unsupported" ? (ios && !standalone ? "En iPhone: primero instala la app (Compartir → Agregar a inicio) y ábrela desde el ícono." : "Este navegador no permite notificaciones.")
              : "Recibe en el celular un aviso cuando llegue un pedido pagado o un cliente pida un asesor."}
          </p>
          {msg && <p className={`mt-1 text-xs font-semibold ${msg.startsWith("Listo") || msg.includes("enviada") ? "text-emerald-700" : "text-red-600"}`}>{msg}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {standalone ? <span className="self-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">✓ Estás en la app</span>
          : installed && !installable ? <button type="button" onClick={() => setHowTo((v) => !v)} className="btn-ghost text-xs">✓ App instalada en este equipo</button>
          : <button type="button" onClick={install} className="btn-secondary">⬇️ Instalar app</button>}
        {push === "off" && <button type="button" disabled={busy} onClick={enable} className="btn-primary">🔔 Activar notificaciones</button>}
        {push === "on" && (
          <>
            <button type="button" disabled={busy} onClick={test} className="btn-secondary">Probar</button>
            <button type="button" disabled={busy} onClick={disable} className="btn-ghost">Desactivar</button>
          </>
        )}
      </div>
    </div>
    {howTo && !standalone && (
      <div className="mt-4 rounded-xl bg-doshi-50 p-4 text-sm text-gray-700">
        {installed ? (
          <p><b>La app ya está instalada en este equipo.</b> Ábrela desde su ícono <b>Doshi Admin</b> en el menú Inicio, el escritorio o la barra de tareas. Si la desinstalaste, recarga esta página y vuelve a tocar “Instalar app”.</p>
        ) : (
          <ul className="list-disc space-y-1 pl-5">
            <li><b>PC (Chrome, Edge o Brave):</b> toca el ícono de instalar <b>⊕</b> a la derecha de la barra de direcciones, o el menú <b>⋮ → Guardar y compartir / Aplicaciones → Instalar Doshi Admin</b>.</li>
            <li><b>Android:</b> menú <b>⋮ → Instalar app</b> o <b>Agregar a la pantalla principal</b> (o usa el archivo .apk).</li>
            <li><b>iPhone (Safari):</b> botón <b>Compartir → Agregar a inicio</b>.</li>
          </ul>
        )}
      </div>
    )}
    {devices.length > 0 && (
      <div className="mt-4 border-t pt-3">
        <p className="mb-2 text-xs font-black uppercase tracking-wider text-gray-500">Tus dispositivos con notificaciones</p>
        <ul className="space-y-2 text-sm">
          {devices.map((d) => {
            const accepted = d.lastStatus?.startsWith("20");
            const got = d.lastAckAt && d.lastSentAt && new Date(d.lastAckAt).getTime() >= new Date(d.lastSentAt).getTime() - 5000;
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-gray-50 px-3 py-2">
                <span className="font-bold text-gray-800">{deviceName(d.userAgent)}{d.current && <span className="ml-1 rounded-full bg-doshi-100 px-2 text-[11px] text-doshi-800">este</span>}</span>
                <span className="text-xs text-gray-500">Último envío: {when(d.lastSentAt)}</span>
                {d.lastSentAt && <span className={`rounded-full px-2 text-[11px] font-bold ${accepted ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`} title={d.lastStatus ?? ""}>{accepted ? "Enviada ✓" : d.lastStatus?.startsWith("NO-MOSTRADA") ? `El dispositivo no pudo mostrarla: ${d.lastStatus.slice(12)}` : `Error ${d.lastStatus?.split(" ")[0]}`}</span>}
                {d.lastSentAt && accepted && <span className={`rounded-full px-2 text-[11px] font-bold ${got ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{got ? "Recibida y mostrada ✓" : "No confirmada en el dispositivo"}</span>}
                <button type="button" onClick={() => removeDevice(d.id)} className="ml-auto text-xs text-red-600 hover:underline">Quitar</button>
              </li>
            );
          })}
        </ul>
      </div>
    )}
    </section>
  );
}
