"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SearchIcon } from "./icons";

export function SearchBar() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  useEffect(() => setQ(params.get("q") ?? ""), [params]);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const sp = new URLSearchParams();
        if (q.trim()) sp.set("q", q.trim());
        router.push(`/${sp.toString() ? `?${sp}` : ""}`);
      }}
      className="relative"
    >
      <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-doshi-400" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar mugs, pines, camisetas…" className="input rounded-full pl-10" aria-label="Buscar productos" />
    </form>
  );
}
