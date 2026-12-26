"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type TicketRow = Database["public"]["Tables"]["support_tickets"]["Row"];
type MessageRow = Database["public"]["Tables"]["support_messages"]["Row"];

export default function AdminSoportePage() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [reply, setReply] = useState("");

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("support_tickets")
      .select("*")
      .order("updated_at", { ascending: false })
      .then(({ data }) => {
        if (data) {
          setTickets(data);
          if (data[0]) setActiveId(data[0].id);
        }
      });
  }, []);

  useEffect(() => {
    if (!activeId) return;
    const supabase = createClient();
    supabase
      .from("support_messages")
      .select("*")
      .eq("ticket_id", activeId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (data) setMessages(data);
      });

    const ch = supabase
      .channel(`admin-ticket-${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: `ticket_id=eq.${activeId}`,
        },
        (payload) => setMessages((prev) => [...prev, payload.new as MessageRow])
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [activeId]);

  const sendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !reply.trim()) return;
    const supabase = createClient();
    const bodyText = reply.trim();
    const { error } = await supabase.from("support_messages").insert({
      ticket_id: activeId,
      sender_role: "ADMIN",
      sender_name: "Soporte Soul Store",
      body: bodyText,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setReply("");
    fetch("/api/notifications/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "SUPPORT_ADMIN_REPLY",
        ticketId: activeId,
        messagePreview: bodyText,
      }),
    }).catch(() => {});
  };

  const setTicketStatus = async (status: "OPEN" | "IN_PROGRESS" | "RESOLVED") => {
    if (!activeId) return;
    const supabase = createClient();
    await supabase.from("support_tickets").update({ status }).eq("id", activeId);
    setTickets((prev) => prev.map((t) => (t.id === activeId ? { ...t, status } : t)));
    toast.success(`Ticket marcado como ${status}`);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
      <div className="space-y-2 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
        <h1 className="font-[var(--font-display)] text-2xl font-bold">Tickets de Soporte</h1>
        {tickets.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveId(t.id)}
            className={`w-full border p-3 text-left text-xs ${
              activeId === t.id
                ? "border-[var(--accent-primary)] bg-[var(--surface-base)]"
                : "border-[var(--border-hairline)]"
            }`}
          >
            <div className="flex justify-between">
              <strong className="text-[var(--ink-primary)]">{t.user_name}</strong>
              <span className="font-mono text-[var(--accent-yellow)]">{t.status}</span>
            </div>
            <p className="font-mono text-[11px] text-[var(--accent-pink)]">{t.tag_code}</p>
          </button>
        ))}
      </div>

      <div className="flex min-h-[460px] flex-col border border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
          <span className="font-mono text-xs uppercase text-[var(--accent-yellow)]">
            Consola Realtime Operador
          </span>
          {activeId && (
            <div className="flex gap-1.5">
              {(["OPEN", "IN_PROGRESS", "RESOLVED"] as const).map((st) => (
                <ActionButton
                  key={st}
                  variant="hairline"
                  className="px-2 py-1 text-[10px]"
                  onClick={() => setTicketStatus(st)}
                >
                  {st}
                </ActionButton>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.sender_role === "USER" ? "justify-start" : "justify-end"}`}
            >
              <div
                className={`max-w-[80%] border px-3 py-2 text-xs ${
                  m.sender_role === "USER"
                    ? "border-[var(--border-hairline)] bg-[var(--surface-base)]"
                    : "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20"
                }`}
              >
                <span className="block font-mono text-[10px] text-[var(--ink-muted)]">
                  {m.sender_name}
                </span>
                <p className="mt-1 whitespace-pre-wrap text-sm">{m.body}</p>
              </div>
            </div>
          ))}
        </div>

        {activeId && (
          <form
            onSubmit={sendAdminReply}
            className="flex gap-2 border-t border-[var(--border-hairline)] p-3"
          >
            <input
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Responder al cliente..."
              className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
            />
            <ActionButton type="submit" variant="tactile" className="px-4">
              <Send className="h-4 w-4" />
            </ActionButton>
          </form>
        )}
      </div>
    </div>
  );
}
