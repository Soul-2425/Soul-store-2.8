"use client";

import { useEffect, useState } from "react";
import { Headphones, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type TagRow = Database["public"]["Tables"]["support_tags"]["Row"];
type TicketRow = Database["public"]["Tables"]["support_tickets"]["Row"];
type MessageRow = Database["public"]["Tables"]["support_messages"]["Row"];

export function SupportClient({
  user,
  tags,
  initialTickets,
  preselectedTag,
}: {
  user: { id: string; displayName: string };
  tags: TagRow[];
  initialTickets: TicketRow[];
  preselectedTag?: string;
}) {
  const [tickets, setTickets] = useState<TicketRow[]>(initialTickets);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(
    initialTickets[0]?.id ?? null
  );
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [newTagCode, setNewTagCode] = useState<string>(
    preselectedTag || tags[0]?.code || "OTRA_CONSULTA"
  );
  const [orderRef, setOrderRef] = useState("");
  const [firstMessage, setFirstMessage] = useState("");
  const [replyText, setReplyText] = useState("");

  useEffect(() => {
    if (!activeTicketId) return;
    const supabase = createClient();

    supabase
      .from("support_messages")
      .select("*")
      .eq("ticket_id", activeTicketId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (data) setMessages(data);
      });

    const channel = supabase
      .channel(`ticket-${activeTicketId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: `ticket_id=eq.${activeTicketId}`,
        },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as MessageRow]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeTicketId]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstMessage.trim()) return;
    const supabase = createClient();
    const tag = tags.find((t) => t.code === newTagCode);

    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .insert({
        user_id: user.id,
        user_name: user.displayName,
        tag_code: newTagCode,
        tag_label: tag?.label ?? newTagCode,
        order_number: orderRef.trim() || null,
        last_message_preview: firstMessage.trim().slice(0, 120),
        unread_by_admin: 1,
      })
      .select("*")
      .single();

    if (error || !ticket) {
      toast.error(error?.message ?? "No se pudo crear el ticket");
      return;
    }

    const msgText = firstMessage.trim();
    await supabase.from("support_messages").insert({
      ticket_id: ticket.id,
      sender_role: "USER",
      sender_name: user.displayName,
      body: msgText,
    });

    fetch("/api/notifications/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "SUPPORT_USER_MESSAGE",
        ticketId: ticket.id,
        messagePreview: msgText,
        tagLabel: tag?.label ?? newTagCode,
      }),
    }).catch(() => {});

    setTickets((prev) => [ticket, ...prev]);
    setActiveTicketId(ticket.id);
    setFirstMessage("");
    setOrderRef("");
    toast.success("Ticket creado — Soporte conectado en tiempo real");
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicketId || !replyText.trim()) return;
    const msgText = replyText.trim();
    const supabase = createClient();
    const { error } = await supabase.from("support_messages").insert({
      ticket_id: activeTicketId,
      sender_role: "USER",
      sender_name: user.displayName,
      body: msgText,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setReplyText("");
    fetch("/api/notifications/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "SUPPORT_USER_MESSAGE",
        ticketId: activeTicketId,
        messagePreview: msgText,
      }),
    }).catch(() => {});
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.3fr]">
      <div className="space-y-6">
        {/* Nuevo Ticket */}
        <form
          onSubmit={handleCreateTicket}
          className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[var(--accent-yellow)]" />
            <h2 className="font-[var(--font-display)] text-lg font-bold">Nuevo Chat de Soporte</h2>
          </div>

          <select
            value={newTagCode}
            onChange={(e) => setNewTagCode(e.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-primary)]"
          >
            {tags.map((t) => (
              <option key={t.id} value={t.code}>
                {t.label} ({t.code})
              </option>
            ))}
          </select>

          <input
            value={orderRef}
            onChange={(e) => setOrderRef(e.target.value)}
            placeholder="Orden opcional (ej. Soul-000001)"
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)]"
          />

          <textarea
            required
            rows={3}
            value={firstMessage}
            onChange={(e) => setFirstMessage(e.target.value)}
            placeholder="Describe tu consulta..."
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)]"
          />

          <ActionButton type="submit" variant="tactile" className="w-full text-xs">
            Iniciar Chat
          </ActionButton>
        </form>

        {/* Lista de Tickets */}
        <div className="space-y-2 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
          <h3 className="font-mono text-xs uppercase text-[var(--ink-muted)]">Mis Conversaciones</h3>
          {tickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTicketId(t.id)}
              className={`w-full border p-3 text-left ${
                activeTicketId === t.id
                  ? "border-[var(--accent-primary)] bg-[var(--surface-base)]"
                  : "border-[var(--border-hairline)] bg-transparent hover:border-[var(--accent-yellow)]"
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--accent-pink)]">{t.tag_label}</span>
                <span className="font-mono text-[10px] uppercase text-[var(--accent-yellow)]">
                  {t.status}
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-[var(--ink-muted)]">
                {t.last_message_preview || "Sin mensajes"}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Ventana de Chat Tipo WhatsApp */}
      <section className="flex min-h-[460px] flex-col border border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] px-5 py-3">
          <Headphones className="h-4 w-4 text-[var(--accent-yellow)]" />
          <span className="font-mono text-xs uppercase text-[var(--ink-primary)]">
            {activeTicketId ? "Chat en Tiempo Real" : "Selecciona o crea una conversación"}
          </span>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {messages.map((m) => {
            const isUser = m.sender_role === "USER";
            return (
              <div key={m.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] border px-3.5 py-2.5 text-sm ${
                    isUser
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-[var(--ink-primary)]"
                      : "border-[var(--accent-yellow)] bg-[var(--surface-base)] text-[var(--ink-primary)]"
                  }`}
                >
                  <span className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    {m.sender_name} · {m.sender_role}
                  </span>
                  <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                </div>
              </div>
            );
          })}
        </div>

        {activeTicketId && (
          <form
            onSubmit={handleSendReply}
            className="flex gap-2 border-t border-[var(--border-hairline)] p-3"
          >
            <input
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Escribe un mensaje..."
              className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
            <ActionButton type="submit" variant="highlight" className="px-4">
              <Send className="h-4 w-4" />
            </ActionButton>
          </form>
        )}
      </section>
    </div>
  );
}
