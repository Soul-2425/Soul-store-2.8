"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type NotifRow = Database["public"]["Tables"]["notification_messages"]["Row"];

export function NotificationsClient({
  userId,
  initialItems,
}: {
  userId: string;
  initialItems: NotifRow[];
}) {
  const [items, setItems] = useState<NotifRow[]>(initialItems);
  const [channelFilter, setChannelFilter] = useState<"ALL" | "ORDERS" | "SOCIAL" | "SYSTEM">("ALL");

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase
      .channel(`notifs-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notification_messages",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          setItems((prev) => [payload.new as NotifRow, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId]);

  const markRead = async (id: string) => {
    const supabase = createClient();
    await supabase.from("notification_messages").update({ is_read: true }).eq("id", id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const filtered =
    channelFilter === "ALL" ? items : items.filter((n) => n.channel === channelFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[var(--accent-yellow)]" />
          <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
            Centro de Notificaciones
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["ALL", "ORDERS", "SOCIAL", "SYSTEM"] as const).map((tab) => (
            <ActionButton
              key={tab}
              variant={channelFilter === tab ? "tactile" : "hairline"}
              className="px-3 py-1.5 text-xs"
              onClick={() => setChannelFilter(tab)}
            >
              {tab}
            </ActionButton>
          ))}
        </div>
      </div>

      {/* Bandeja estilo WhatsApp */}
      <div className="space-y-3">
        {filtered.length > 0 ? (
          filtered.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && markRead(n.id)}
              className={`cursor-pointer border p-4 ${
                n.is_read
                  ? "border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
                  : "border-[var(--accent-yellow)] bg-[var(--surface-subtle)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase text-[var(--accent-pink)]">
                  {n.channel} {n.order_number ? `· ${n.order_number}` : ""}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-muted)]">
                  {new Date(n.created_at).toLocaleString("es-VE")}
                  <CheckCheck
                    className={`h-3.5 w-3.5 ${
                      n.is_read ? "text-[var(--accent-yellow)]" : "text-[var(--ink-muted)]"
                    }`}
                  />
                </span>
              </div>
              <h2 className="mt-1 font-semibold text-[var(--ink-primary)]">{n.title}</h2>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">{n.body}</p>
            </div>
          ))
        ) : (
          <p className="border border-dashed border-[var(--border-hairline)] p-8 text-center font-mono text-xs text-[var(--ink-muted)]">
            No tienes notificaciones en esta categoría.
          </p>
        )}
      </div>
    </div>
  );
}
