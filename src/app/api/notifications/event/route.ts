import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { canAccessModule, enforceRateLimit, getAuthContext } from "@/lib/security/auth-guard";
import { dispatchNotification, getStaffUserIdsReliable } from "@/lib/services/notifications";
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

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const allowed = await enforceRateLimit(`notif:event:${authCtx.userId}`, 25, 60);
  if (!allowed) {
    return NextResponse.json(
      { error: "Demasiados eventos seguidos. Espera un momento." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as EventPayload | null;
  if (!body?.type) {
    return NextResponse.json({ error: "Evento inválido" }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const actorDisplayName = authCtx.profile.display_name || "Un usuario";

  try {
    if (body.type === "SOCIAL_LIKE") {
      const staffIds = await getStaffUserIdsReliable();
      await Promise.all(
        staffIds.map((staffId) =>
          dispatchNotification({
            recipientId: staffId,
            channel: "SOCIAL",
            eventKey: "SOCIAL_NEW_LIKE",
            relatedPostId: body.postId,
            pushUrl: "/comunidad",
            variables: {
              cliente: actorDisplayName,
              juego: (body.productName || "una publicación").slice(0, 100),
            },
          }),
        ),
      );
      return NextResponse.json({ ok: true, notified: staffIds.length });
    }

    if (body.type === "SOCIAL_COMMENT") {
      const staffIds = await getStaffUserIdsReliable();
      await Promise.all(
        staffIds.map((staffId) =>
          dispatchNotification({
            recipientId: staffId,
            channel: "SOCIAL",
            eventKey: "SOCIAL_NEW_COMMENT",
            relatedPostId: body.postId,
            pushUrl: "/comunidad",
            variables: {
              cliente: actorDisplayName,
              juego: (body.productName || "una publicación").slice(0, 100),
            },
          }),
        ),
      );
      return NextResponse.json({ ok: true, notified: staffIds.length });
    }

    if (body.type === "SUPPORT_ADMIN_REPLY") {
      if (!canAccessModule(authCtx, "soporte")) {
        return NextResponse.json({ error: "No autorizado" }, { status: 403 });
      }

      const { data: ticket } = await admin
        .from("support_tickets")
        .select("user_id, tag_label, order_number")
        .eq("id", body.ticketId)
        .maybeSingle();

      if (!ticket?.user_id) {
        return NextResponse.json({ ok: false, error: "Ticket no encontrado" }, { status: 404 });
      }

      const title = `Soporte Soul Store · ${ticket.tag_label}`;
      const text = (body.messagePreview || "").slice(0, 140);

      await admin.from("notification_messages").insert({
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
      const { data: ownTicket } = await admin
        .from("support_tickets")
        .select("id, user_id, tag_label")
        .eq("id", body.ticketId)
        .maybeSingle();

      if (!ownTicket || ownTicket.user_id !== authCtx.userId) {
        return NextResponse.json({ error: "Ticket no válido para este usuario" }, { status: 403 });
      }

      const staffIds = await getStaffUserIdsReliable();
      const title = `Nuevo mensaje de Soporte · ${ownTicket.tag_label}`;
      const text = (body.messagePreview || "").slice(0, 140);

      await Promise.all(
        staffIds.map(async (staffId) => {
          await admin.from("notification_messages").insert({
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
