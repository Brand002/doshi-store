"use client";
import { useState } from "react";
import { AgentConsole } from "./agent-console";
import { CouponsPanel, PromoPanel, RunsPanel } from "./panels";

const TABS = [
  { id: "agente", label: "🤖 Agente" },
  { id: "cupones", label: "🎟️ Cupones" },
  { id: "barra", label: "📢 Barra de promo" },
  { id: "historial", label: "🧾 Historial del agente" },
] as const;

export function AgentTabs() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("agente");
  return (
    <div className="space-y-4">
      <div className="flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-bold ${tab === t.id ? "bg-doshi-600 text-white" : "text-gray-600 hover:bg-doshi-50"}`}>{t.label}</button>
        ))}
      </div>
      {/* El chat se mantiene montado para no perder lo escrito al cambiar de pestaña */}
      <div className={tab === "agente" ? "" : "hidden"}><AgentConsole /></div>
      {tab === "cupones" && <CouponsPanel />}
      {tab === "barra" && <PromoPanel />}
      {tab === "historial" && <RunsPanel />}
    </div>
  );
}
