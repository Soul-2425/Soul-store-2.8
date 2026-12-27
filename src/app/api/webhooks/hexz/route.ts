import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { verifyHexzWebhookSignature } from "@/lib/adapters/hexz-recargas";
import {
  createDeliverySocialPost,
  dispatchNotification,
} from "@/lib/services/notifications";
import type { Database } from "@/lib/types/database.types";

interface HexzWebhookEvent {
  event_id?: string;
  event?: string;
  sandbox?: boolean;
  occurred_at?: string;
  order?: {
    id?: string;
    reference?: string;
    status?: string;
    product_id?: string;
    product_name?: string;
    total_amount?: string;
    delivered_count?: number;
    refund?: { refunded?: boolean; amount?: string };
  };
}

export async function POST(request: Request) {
  const webhookSecret = (process.env.HEXZ_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook deshabilitado: falta configurar HEXZ_WEBHOOK_SECRET en el servidor." },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const ts = request.headers.get("x-hexz-timestamp");
  const sig = request.headers.get("x-hexz-signature");
  const prevSig = request.headers.get("x-hexz-signature-previous");

  const validPrimary = verifyHexzWebhookSignature({
    rawBody,
    timestamp: ts,
    signatureHeader: sig,
    secret: webhookSecret,
  });
  const validPrev = prevSig
    ? verifyHexzWebhookSignature({
        rawBody,
        timestamp: ts,
        signatureHeader: prevSig,
        secret: webhookSecret,
      })
    : false;

  if (!validPrimary && !validPrev) {
    return NextResponse.json({ error: "Firma de webhook inválida" }, { status: 401 });
  }

  let payload: HexzWebhookEvent;
  try {
    payload = JSON.parse(rawBody) as HexzWebhookEvent;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (payload.event === "webhook.test") {
    return NextResponse.json({ ok: true, received: "webhook.test" });
  }

  if (!hasAdminServiceRole() || !payload.order?.reference) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const admin = createAdminSupabaseClient();
  const orderNumber = payload.order.reference;

  const { data: order } = await admin
    .from("orders")
    .select("*")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ ok: true, orderNotFound: orderNumber });
  }

  const hexzEvent = payload.event || "";
  let nextStatus: "PROCESSING" | "COMPLETED" | "REJECTED" | null = null;

  if (hexzEvent === "order.completed") nextStatus = "COMPLETED";
  else if (hexzEvent === "order.processing") nextStatus = "PROCESSING";
  else if (hexzEvent === "order.cancelled" || hexzEvent === "order.failed") {
    nextStatus = "REJECTED";
  }

  const updateData: Database["public"]["Tables"]["orders"]["Update"] = {
    api_response_log: JSON.stringify({
      webhookEventId: payload.event_id,
      event: hexzEvent,
      hexzOrderId: payload.order.id,
      hexzStatus: payload.order.status,
      occurredAt: payload.occurred_at,
    }),
  };

  if (nextStatus && order.status !== "COMPLETED") {
    updateData.status = nextStatus;
    if (nextStatus === "COMPLETED") {
      updateData.is_auto_delivered = true;
    }
  }

  const { data: updatedOrder } = await admin
    .from("orders")
    .update(updateData)
    .eq("id", order.id)
    .select("*")
    .single();

  if (updatedOrder && nextStatus === "COMPLETED" && order.status !== "COMPLETED") {
    const { data: node } = await admin
      .from("catalog_nodes")
      .select("image")
      .eq("id", updatedOrder.catalog_node_id)
      .maybeSingle();

    await createDeliverySocialPost(updatedOrder, node?.image ?? null);

    if (updatedOrder.user_id) {
      await dispatchNotification({
        recipientId: updatedOrder.user_id,
        channel: "ORDERS",
        eventKey: "CLIENT_ORDER_COMPLETED",
        orderNumber: updatedOrder.order_number,
        variables: {
          cliente: updatedOrder.customer_name,
          orden: updatedOrder.order_number,
          juego: updatedOrder.product_name,
          precio: `${updatedOrder.price} ${updatedOrder.currency_code}`,
          pais: updatedOrder.country_code,
        },
      });
    }
  }

  return NextResponse.json({ ok: true, orderNumber, event: hexzEvent });
}
