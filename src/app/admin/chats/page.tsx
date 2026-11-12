import { requireAdmin } from "@/lib/auth";
import { ChatsConsole } from "./chats-console";

export const dynamic = "force-dynamic";
export const metadata = { title: "Chats con clientes" };

export default async function ChatsPage({ searchParams }: { searchParams: { chat?: string } }) {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-doshi-950">💬 Chats con clientes</h1>
        <p className="text-sm text-gray-500">Aquí llegan los clientes que piden hablar con un asesor desde el chat de la tienda. Se actualiza solo.</p>
      </div>
      <ChatsConsole initialId={searchParams.chat ?? null} />
    </div>
  );
}
