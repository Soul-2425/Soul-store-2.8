"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type SocialLink = Database["public"]["Tables"]["official_social_links"]["Row"];

export default function AdminRedesOficialesPage() {
  const [links, setLinks] = useState<SocialLink[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("1");

  const load = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("official_social_links")
      .select("*")
      .order("sort_order");
    if (data) setLinks(data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.from("official_social_links").insert({
      name,
      url,
      logo_key: name.toLowerCase(),
      sort_order: Number(sortOrder) || 0,
      is_active: true,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setName("");
    setUrl("");
    toast.success("Red oficial agregada");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <h1 className="font-[var(--font-display)] text-3xl font-bold">
          Redes Oficiales (Pie de Página)
        </h1>
      </div>

      <form
        onSubmit={handleAdd}
        className="flex flex-wrap gap-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Red (Instagram, WhatsApp, TikTok)"
          className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        />
        <input
          required
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
          className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
        />
        <input
          type="number"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className="w-20 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
        />
        <ActionButton type="submit" variant="tactile">
          Agregar
        </ActionButton>
      </form>

      <div className="space-y-2">
        {links.map((l) => (
          <div
            key={l.id}
            className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-3 text-xs"
          >
            <div>
              <strong className="text-[var(--ink-primary)]">{l.name}</strong>{" "}
              <span className="font-mono text-[var(--ink-muted)]">{l.url}</span>
            </div>
            <span className="font-mono text-[var(--accent-yellow)]">Orden #{l.sort_order}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
