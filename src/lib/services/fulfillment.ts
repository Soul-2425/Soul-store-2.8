import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { decryptSensitiveText } from "@/lib/security/encryption";
import { getProviderAdapter } from "@/lib/adapters/providers";
import {
  createDeliverySocialPost,
  dispatchNotification,
} from "@/lib/services/notifications";

export interface FulfillmentResult {
  completed: boolean;
  mode: "STOCK" | "API" | "MANUAL";
  message: string;
}

function resolveOrderServiceCredentials(order: {
  service_credentials_encrypted: string | null;
  service_credentials: unknown;
}): Record<string, unknown> {
  if (order.service_credentials_encrypted) {
    try {
      const parsed = JSON.parse(decryptSensitiveText(order.service_credentials_encrypted));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Fallback to legacy column if decryption fails
    }
  }
  if (order.service_credentials && typeof order.service_credentials === "object" && !Array.isArray(order.service_credentials)) {
    return order.service_credentials as Record<string, unknown>;
  }
  return {};
}

export async function executeAutoFulfillment(orderNumber: string): Promise<FulfillmentResult> {
  if (!hasAdminServiceRole()) {
    return {
      completed: false,
      mode: "MANUAL",
      message: "Configuración del servidor incompleta (SUPABASE_SERVICE_ROLE_KEY requerida).",
    };
  }

  const admin = createAdminSupabaseClient();

  const { data: order } = await admin
    .from("orders")
    .select("*")
    .eq("order_number", orderNumber)
    .single();

  if (!order) {
    return { completed: false, mode: "MANUAL", message: "Orden no encontrada." };
  }

  const { data: node } = await admin
    .from("catalog_nodes")
    .select("*")
    .eq("id", order.catalog_node_id)
    .single();

  if (!node) {
    return { completed: false, mode: "MANUAL", message: "Nodo de catálogo no encontrado." };
  }

  // 1. Auto-entrega desde Bodega de Stock Digital (FOR UPDATE SKIP LOCKED)
  if (node.uses_stock_storage) {
    const { data: dispatched, error } = await admin.rpc("dispatch_stock_item", {
      p_catalog_node_id: node.id,
      p_order_number: order.order_number,
    });

    const stockRow = Array.isArray(dispatched) ? dispatched[0] : null;
    if (error || !stockRow) {
      return {
        completed: false,
        mode: "STOCK",
        message: "Sin unidades AVAILABLE en bodega digital; queda en PROCESSING para atención manual.",
      };
    }

    const { data: updatedOrder } = await admin
      .from("orders")
      .update({
        status: "COMPLETED",
        delivered_stock_item_id: stockRow.stock_item_id,
        delivered_payload_encrypted: stockRow.payload_encrypted,
        is_auto_delivered: true,
        api_response_log: JSON.stringify({ mode: "STOCK", stockItemId: stockRow.stock_item_id }),
      })
      .eq("id", order.id)
      .select("*")
      .single();

    if (updatedOrder) {
      await createDeliverySocialPost(updatedOrder, node.image);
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

    return {
      completed: true,
      mode: "STOCK",
      message: "Ítem de stock digital entregado automáticamente.",
    };
  }

  // 2. Auto-entrega vía Proveedor API
  if (node.is_auto_fulfillment && node.provider_id && node.external_provider_sku) {
    const { data: provider } = await admin
      .from("api_providers")
      .select("*")
      .eq("id", node.provider_id)
      .eq("is_active", true)
      .maybeSingle();

    if (!provider) {
      return {
        completed: false,
        mode: "API",
        message: "Proveedor API inactivo o no encontrado.",
      };
    }

    const adapter = getProviderAdapter(provider.adapter_code);
    const serviceCredentials = resolveOrderServiceCredentials(order);
    const result = await adapter.fulfillOrder(provider.base_url, {
      orderNumber: order.order_number,
      externalSku: node.external_provider_sku,
      serviceCredentials,
    });

    if (!result.success) {
      await admin
        .from("orders")
        .update({ api_response_log: JSON.stringify(result.rawLog) })
        .eq("id", order.id);

      return { completed: false, mode: "API", message: result.deliveredMessage };
    }

    const { data: updatedOrder } = await admin
      .from("orders")
      .update({
        status: "COMPLETED",
        is_auto_delivered: true,
        api_response_log: JSON.stringify(result.rawLog),
      })
      .eq("id", order.id)
      .select("*")
      .single();

    if (updatedOrder) {
      await createDeliverySocialPost(updatedOrder, node.image);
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

    return {
      completed: true,
      mode: "API",
      message: result.deliveredMessage,
    };
  }

  return {
    completed: false,
    mode: "MANUAL",
    message: "Producto de entrega manual; permanece en PROCESSING.",
  };
}
