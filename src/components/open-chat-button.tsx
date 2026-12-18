"use client";

/** Abre el chat de la tienda (el widget escucha este evento). Reemplaza al correo de atención. */
export function openChat() { window.dispatchEvent(new Event("doshi:open-chat")); }

export function OpenChatButton({ children = "💬 Hablar con un asesor", className = "btn-secondary" }: { children?: React.ReactNode; className?: string }) {
  return <button type="button" onClick={openChat} className={className}>{children}</button>;
}

export function OpenChatLink({ children = "el chat de la tienda", className = "font-bold text-doshi-700 underline underline-offset-2" }: { children?: React.ReactNode; className?: string }) {
  return <button type="button" onClick={openChat} className={className}>{children}</button>;
}
