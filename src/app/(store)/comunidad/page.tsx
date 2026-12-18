import { OpenCommunityButton } from "@/components/community-widget";

export const metadata = { title: "Chat de los doshis" };

/** /comunidad abre la ventana del chat de los doshis (igual que el botón 🐾 del encabezado) */
export default function CommunityPage() {
  return (
    <div className="mx-auto max-w-xl space-y-3 py-10 text-center">
      <p className="text-5xl">🐾</p>
      <h1 className="text-3xl font-black text-doshi-950">Chat de los doshis</h1>
      <p className="text-gray-600">Habla con otros doshis de la comunidad. Solo texto, y el chat se borra cada lunes.</p>
      <OpenCommunityButton className="btn-primary px-6 py-3">Abrir el chat</OpenCommunityButton>
    </div>
  );
}
