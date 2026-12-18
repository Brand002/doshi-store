import { requireAdmin } from "@/lib/auth";
import { CommunityChat } from "@/components/community-chat";

export const dynamic = "force-dynamic";
export const metadata = { title: "Chat de la comunidad" };

export default async function AdminCommunity() {
  await requireAdmin();
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-black text-doshi-950">🐾 Chat de la comunidad</h1>
        <p className="text-sm text-gray-500">El chat general de los clientes. Puedes escribir y moderar: 🗑 borra un mensaje; ⛔ bloquea 7 días a la persona y borra sus mensajes. Se vacía solo cada lunes a las 12:00 a. m.</p>
      </div>
      <CommunityChat admin />
    </div>
  );
}
