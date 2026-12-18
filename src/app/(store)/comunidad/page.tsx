import { CommunityChat } from "@/components/community-chat";

export const metadata = { title: "Chat de los doshis" };

/** Chat de la comunidad a pantalla completa (como el chat con asesor) */
export default function CommunityPage() {
  return <CommunityChat fullscreen />;
}
