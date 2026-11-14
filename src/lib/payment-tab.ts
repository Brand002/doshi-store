"use client";
/**
 * Abre la pantalla de pago de Wompi en una PESTAÑA NUEVA y deja la tienda abierta.
 * La pestaña se abre al instante (dentro del clic) para que el navegador no la bloquee,
 * y luego se le pone la dirección de pago cuando el servidor la entrega.
 */
export function openPaymentTab(): Window | null {
  const w = window.open("", "_blank");
  if (!w) return null;
  try {
    w.document.title = "Abriendo el pago…";
    w.document.body.style.cssText = "margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f6f1ff;color:#3a1572";
    w.document.body.innerHTML = '<div style="text-align:center"><div style="font-size:40px">💳</div><p style="font-weight:700">Abriendo el pago seguro con Wompi…</p></div>';
  } catch { /* algunos navegadores no dejan escribir: no pasa nada */ }
  return w;
}

/** Lleva la pestaña al pago. Si el navegador bloqueó la pestaña nueva, abre el pago en esta misma. Devuelve true si quedó en otra pestaña. */
export function sendToPayment(w: Window | null, url: string): boolean {
  const abs = new URL(url, window.location.origin).href;
  if (w && !w.closed) {
    try { w.opener = null; } catch { /* ignore */ }
    w.location.href = abs;
    return true;
  }
  window.location.href = abs;
  return false;
}
