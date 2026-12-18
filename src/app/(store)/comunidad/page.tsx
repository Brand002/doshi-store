import { CommunityChat } from "@/components/community-chat";

export const metadata = { title: "Chat de la comunidad" };

export default function CommunityPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-3xl font-black text-doshi-950">🐾 Chat de los doshis</h1>
        <p className="text-sm text-gray-500">Habla con otros doshis de la comunidad. Los que tienen cuenta salen con su nombre; los demás, como “Doshi” y un número. Solo texto, y el chat se borra cada lunes. Para dudas de tus pedidos usa el chat de atención (botón de abajo a la derecha).</p>
      </div>
      <CommunityChat />
      <ul className="list-disc space-y-1 pl-5 text-xs text-gray-500">
        <li>No compartas datos personales (teléfono, dirección, documentos, contraseñas).</li>
        <li>Nada de insultos, spam ni contenido ofensivo: la tienda puede borrar mensajes y bloquear a quien no cumpla.</li>
      </ul>
    </div>
  );
}
