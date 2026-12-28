import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { canAccessModule, getAuthContext, recordAuditLog } from "@/lib/security/auth-guard";
import { decryptSensitiveText } from "@/lib/security/encryption";
import { updateOrderStatusSchema } from "@/lib/validators/schemas";
import {
  createDeliverySocialPost,
  dispatchNotification,
} from "@/lib/services/notifications";
import { executeAutoFulfillment } from "@/lib/services/fulfillment";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const authCtx = await getAuthContext();

  if (!authCtx) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const admin = createAdminSupabaseClient();
  const { data: order } = await admin
    .from("orders")
    .select("*")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
  }

  const isStaff = canAccessModule(authCtx, "pedidos");
  if (!isStaff && order.user_id !== authCtx.userId) {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  let receiptSignedUrl: string | null = null;
  if (order.payment_receipt_key && !order.payment_receipt_key.startsWith("WALLET")) {
    const { data: signed } = await admin.storage
      .from("receipts")
      .createSignedUrl(order.payment_receipt_key, 300);
    receiptSignedUrl = signed?.signedUrl ?? null;
  }

  let deliveredPayload: string | null = null;
  if (order.delivered_payload_encrypted) {
    try {
      deliveredPayload = decryptSensitiveText(order.delivered_payload_encrypted);
    } catch {
      deliveredPayload = null;
    }
  }

  let serviceCredentials: Record<string, unknown> = {};
  if (order.service_credentials_encrypted) {
    try {
      const parsed = JSON.parse(decryptSensitiveText(order.service_credentials_encrypted));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        serviceCredentials = parsed as Record<string, unknown>;
      }
    } catch {
      serviceCredentials = {};
    }
  } else if (order.service_credentials && typeof order.service_credentials === "object") {
    serviceCredentials = order.service_credentials as Record<string, unknown>;
  }

  let customerProfile: {
    whatsapp: string | null;
    nickname: string | null;
    base_role: string;
    tier_grade: string;
  } | null = null;

  if (isStaff && order.user_id) {
    const { data: prof } = await admin
      .from("user_profiles")
      .select("whatsapp, nickname, base_role, tier_grade")
      .eq("user_id", order.user_id)
      .maybeSingle();
    customerProfile = prof ?? null;
  }

  const safeOrder = isStaff
    ? order
    : {
        ...order,
        api_response_log: null,
        service_credentials_encrypted: null,
        delivered_payload_encrypted: null,
      };

  return NextResponse.json({
    order: safeOrder,
    receiptSignedUrl,
    deliveredPayload,
    serviceCredentials: isStaff ? serviceCredentials : undefined,
    customerProfile: isStaff ? customerProfile : undefined,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const authCtx = await getAuthContext();

  if (!authCtx || !canAccessModule(authCtx, "pedidos")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const parsed = updateOrderStatusSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Estado inválido", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: updated, error } = await admin
    .from("orders")
    .update({ status: parsed.data.status })
    .eq("order_number", orderNumber)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message ?? "Orden no encontrada" }, { status: 404 });
  }

  await recordAuditLog({
    actorUserId: authCtx.userId,
    action: `ORDER_STATUS_${parsed.data.status}`,
    module: "pedidos",
    targetId: orderNumber,
  });

  let fulfillment = null;
  if (parsed.data.status === "PROCESSING" && parsed.data.triggerAutoFulfillment) {
    fulfillment = await executeAutoFulfillment(orderNumber);
  } else if (parsed.data.status === "COMPLETED") {
    const { data: node } = await admin
      .from("catalog_nodes")
      .select("image")
      .eq("id", updated.catalog_node_id)
      .maybeSingle();
    await createDeliverySocialPost(updated, node?.image);
  }

  const eventMap = {
    NEW_ORDER: "CLIENT_ORDER_NEW",
    PROCESSING: "CLIENT_ORDER_PROCESSING",
    COMPLETED: "CLIENT_ORDER_COMPLETED",
    REJECTED: "CLIENT_ORDER_REJECTED",
  } as const;

  if (updated.user_id && !fulfillment?.completed) {
    await dispatchNotification({
      recipientId: updated.user_id,
      channel: "ORDERS",
      eventKey: eventMap[parsed.data.status],
      orderNumber: updated.order_number,
      variables: {
        cliente: updated.customer_name,
        orden: updated.order_number,
        juego: updated.product_name,
        precio: `${updated.price} ${updated.currency_code}`,
        pais: updated.country_code,
      },
    });
  }

  return NextResponse.json({ ok: true, order: updated, fulfillment });
}
