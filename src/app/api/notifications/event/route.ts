import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { dispatchNotification } from "@/lib/services/notifications";
import { sendWebPushToUser } from "@/lib/services/web-push";

type EventPayload =
  | { type: "SOCIAL_LIKE"; postId: string; actorName: string; productName?: string }
  | {
      type: "SOCIAL_COMMENT";
      postId: string;
      actorName: string;
      comment: string;
      productName?: string;
    }
  | { type: "SUPPORT_ADMIN_REPLY"; ticketId: string; messagePreview: string }
  | { type: "SUPPORT_USER_MESSAGE"; ticketId: string; messagePreview: string; tagLabel?: string };

async function getStaffUserIds(
  db: ReturnType<typeof createAdminSupabaseClient> | Awaited<ReturnType<typeof createServerSupabaseClient>>,
): Promise<string[]> {
  const { data } = await db
    .from("user_profiles")
    .select("user_id")
    .in("base_role", ["SUPER_ADMIN", "MODERATOR"]);
  return (data ?? []).map((r) => r.user_id);
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as EventPayload | null;
  if (!body?.type) {
    return NextResponse.json({ error: "Evento inválido" }, { status: 400 });
  }

  const db = hasAdminServiceRole() ? createAdminSupabaseClient() : supabase;

  try {
    if (body.type === "SOCIAL_LIKE") {
      const staffIds = await getStaffUserIds(db);
      await Promise.all(
        staffIds.map((staffId) =>
          dispatchNotification({
            recipientId: staffId,
            channel: "SOCIAL",
            eventKey: "SOCIAL_NEW_LIKE",
            relatedPostId: body.postId,
            pushUrl: "/comunidad",
            variables: {
              cliente: body.actorName || "Un usuario",
              juego: body.productName || "una publicación",
            },
          }),
        ),
      );
      return NextResponse.json({ ok: true, notified: staffIds.length });
    }

    if (body.type === "SOCIAL_COMMENT") {
      const staffIds = await getStaffUserIds(db);
      await Promise.all(
        staffIds.map((staffId) =>
          dispatchNotification({
            recipientId: staffId,
            channel: "SOCIAL",
            eventKey: "SOCIAL_NEW_COMMENT",
            relatedPostId: body.postId,
            pushUrl: "/comunidad",
            variables: {
              cliente: body.actorName || "Un usuario",
              juego: body.productName || "una publicación",
            },
          }),
        ),
      );
      return NextResponse.json({ ok: true, notified: staffIds.length });
    }

    if (body.type === "SUPPORT_ADMIN_REPLY") {
      const { data: ticket } = await db
        .from("support_tickets")
        .select("user_id, tag_label, order_number")
        .eq("id", body.ticketId)
        .maybeSingle();

      if (!ticket?.user_id) {
        return NextResponse.json({ ok: false, error: "Ticket no encontrado" }, { status: 404 });
      }

      const title = `Soporte Soul Store · ${ticket.tag_label}`;
      const text = body.messagePreview.slice(0, 140);

      await db.from("notification_messages").insert({
        recipient_id: ticket.user_id,
        channel: "SYSTEM",
        event_key: "SUPPORT_REPLY",
        title,
        body: text,
        order_number: ticket.order_number ?? null,
      });

      await sendWebPushToUser(ticket.user_id, {
        title,
        body: text,
        url: "/soporte",
        tag: `support-${body.ticketId}`,
      }).catch(() => {});

      return NextResponse.json({ ok: true });
    }

    if (body.type === "SUPPORT_USER_MESSAGE") {
      const staffIds = await getStaffUserIds(db);
      const title = `Nuevo mensaje de Soporte${body.tagLabel ? ` · ${body.tagLabel}` : ""}`;
      const text = body.messagePreview.slice(0, 140);

      await Promise.all(
        staffIds.map(async (staffId) => {
          await db.from("notification_messages").insert({
            recipient_id: staffId,
            channel: "SYSTEM",
            event_key: "SUPPORT_USER_MESSAGE",
            title,
            body: text,
          });
          await sendWebPushToUser(staffId, {
            title,
            body: text,
            url: "/admin/soporte",
            tag: `support-admin-${body.ticketId}`,
          }).catch(() => {});
        }),
      );

      return NextResponse.json({ ok: true, notified: staffIds.length });
    }

    return NextResponse.json({ error: "Tipo de evento no soportado" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error enviando notificación" },
      { status: 500 },
    );
  }
}
