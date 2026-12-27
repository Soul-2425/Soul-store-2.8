import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { sendWebPushToUser } from "@/lib/services/web-push";
import type { Database } from "@/lib/types/database.types";

type EventKey =
  | "ADMIN_NEW_ORDER"
  | "CLIENT_ORDER_NEW"
  | "CLIENT_ORDER_PROCESSING"
  | "CLIENT_ORDER_COMPLETED"
  | "CLIENT_ORDER_REJECTED"
  | "SOCIAL_NEW_LIKE"
  | "SOCIAL_NEW_COMMENT";

export interface NotificationVariables {
  juego?: string;
  cantidad?: string | number;
  precio?: string;
  pais?: string;
  orden?: string;
  cliente?: string;
}

export function interpolateTemplate(
  template: string,
  variables: NotificationVariables
): string {
  return template
    .replaceAll("{juego}", String(variables.juego ?? ""))
    .replaceAll("{cantidad}", String(variables.cantidad ?? "1"))
    .replaceAll("{precio}", String(variables.precio ?? ""))
    .replaceAll("{pais}", String(variables.pais ?? ""))
    .replaceAll("{orden}", String(variables.orden ?? ""))
    .replaceAll("{cliente}", String(variables.cliente ?? ""));
}

export async function getStaffUserIdsReliable(): Promise<string[]> {
  if (!hasAdminServiceRole()) {
    return [];
  }

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("user_profiles")
    .select("user_id")
    .in("base_role", ["SUPER_ADMIN", "MODERATOR"]);

  if (error || !data) {
    return [];
  }
  return data.map((r) => r.user_id);
}

export async function dispatchNotification(params: {
  recipientId: string;
  channel: "ORDERS" | "SOCIAL" | "SYSTEM";
  eventKey: EventKey;
  variables: NotificationVariables;
  orderNumber?: string;
  relatedPostId?: string;
  pushUrl?: string;
}): Promise<void> {
  if (!hasAdminServiceRole()) return;
  const admin = createAdminSupabaseClient();

  const { data: tpl } = await admin
    .from("notification_templates")
    .select("*")
    .eq("event_key", params.eventKey)
    .eq("is_active", true)
    .maybeSingle();

  const title = tpl
    ? interpolateTemplate(tpl.title, params.variables)
    : params.eventKey === "ADMIN_NEW_ORDER"
      ? `Nuevo pedido ${params.orderNumber ?? ""}`
      : params.eventKey === "SOCIAL_NEW_LIKE"
        ? "Nuevo Me Gusta en Comunidad"
        : params.eventKey === "SOCIAL_NEW_COMMENT"
          ? "Nuevo comentario en Comunidad"
          : `Actualización de orden ${params.orderNumber ?? ""}`;

  const body = tpl
    ? interpolateTemplate(tpl.message_template, params.variables)
    : params.eventKey === "SOCIAL_NEW_LIKE"
      ? `${params.variables.cliente ?? "Alguien"} le dio Me Gusta a ${params.variables.juego ?? "una publicación"}.`
      : params.eventKey === "SOCIAL_NEW_COMMENT"
        ? `${params.variables.cliente ?? "Alguien"} comentó en ${params.variables.juego ?? "una publicación"}.`
        : `${params.variables.cliente ?? "Cliente"} · ${params.variables.juego ?? "Servicio"} · ${params.variables.precio ?? ""}`;

  await admin.from("notification_messages").insert({
    recipient_id: params.recipientId,
    channel: params.channel,
    event_key: params.eventKey,
    title,
    body,
    order_number: params.orderNumber ?? null,
    related_post_id: params.relatedPostId ?? null,
  });

  const defaultUrl =
    params.eventKey === "ADMIN_NEW_ORDER"
      ? "/admin/pedidos/nuevos"
      : params.orderNumber
        ? `/orden/${params.orderNumber}`
        : "/notificaciones";

  await sendWebPushToUser(params.recipientId, {
    title,
    body,
    url: params.pushUrl || defaultUrl,
    tag: params.orderNumber ? `order-${params.orderNumber}` : `soul-${params.eventKey}`,
  }).catch((err) => {
    console.error("[notifications] sendWebPushToUser error:", err);
  });
}

export async function notifyStaffNewOrder(
  order: Database["public"]["Tables"]["orders"]["Row"],
): Promise<void> {
  const staffIds = await getStaffUserIdsReliable();
  if (staffIds.length === 0) return;

  await Promise.all(
    staffIds.map((staffId) =>
      dispatchNotification({
        recipientId: staffId,
        channel: "ORDERS",
        eventKey: "ADMIN_NEW_ORDER",
        orderNumber: order.order_number,
        pushUrl: "/admin/pedidos/nuevos",
        variables: {
          cliente: order.customer_name,
          orden: order.order_number,
          juego: order.product_name,
          precio: `${order.price} ${order.currency_code}`,
          pais: order.country_code,
        },
      }),
    ),
  );
}

export async function createDeliverySocialPost(
  order: Database["public"]["Tables"]["orders"]["Row"],
  productImage?: string | null,
): Promise<void> {
  if (!hasAdminServiceRole()) return;
  const admin = createAdminSupabaseClient();

  const sanitizedName = order.customer_name.trim().split(" ")[0] || "Cliente";

  await admin.from("social_posts").upsert(
    {
      order_number: order.order_number,
      customer_display_name: sanitizedName,
      product_name: order.product_name,
      product_image: productImage ?? null,
      delivery_badge: order.is_auto_delivered ? "Entrega Instantánea" : "Entrega Verificada",
    },
    { onConflict: "order_number" }
  );
}
