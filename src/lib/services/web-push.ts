import * as webpush from "web-push";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (process.env.VAPID_SUBJECT || "mailto:soporte@soulstore.app").trim();

  if (!publicKey || !privateKey) {
    console.warn("[web-push] Faltan claves VAPID en el servidor.");
    return false;
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

interface PushSubRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function sendWebPushToUser(
  userId: string,
  payload: WebPushPayload,
): Promise<{ sent: number; failed: number }> {
  if (!ensureVapidConfigured()) {
    return { sent: 0, failed: 0 };
  }

  let subs: PushSubRow[] = [];

  // 1. Intentar primero con admin client (service_role)
  if (hasAdminServiceRole()) {
    try {
      const admin = createAdminSupabaseClient();
      const { data, error } = await admin
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .eq("user_id", userId);
      if (!error && data && data.length > 0) {
        subs = data;
      } else if (error) {
        console.error("[web-push] admin select error:", error.message);
      }
    } catch (err) {
      console.error("[web-push] admin client error:", err);
    }
  }

  // 2. Respaldo con sesión autenticada + RPC SECURITY DEFINER (garantiza llegar al móvil del admin
  // incluso si la orden o mensaje de soporte lo envía un cliente o service_role falla)
  if (subs.length === 0) {
    const supabase = await createServerSupabaseClient();
    const { data: rpcSubs, error: rpcErr } = await supabase.rpc(
      "get_push_subscriptions_for_target" as never,
      { p_user_id: userId } as never,
    );
    const rpcList = rpcSubs as unknown as PushSubRow[] | null;
    if (!rpcErr && Array.isArray(rpcList) && rpcList.length > 0) {
      subs = rpcList;
    } else {
      const { data: directSubs } = await supabase
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .eq("user_id", userId);
      if (directSubs && directSubs.length > 0) {
        subs = directSubs;
      }
    }
  }

  if (subs.length === 0) {
    console.warn(`[web-push] Sin suscripciones para userId=${userId}`);
    return { sent: 0, failed: 0 };
  }

  const jsonPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/notificaciones",
    tag: payload.tag ? `${payload.tag}-${Date.now()}` : `soul-store-${Date.now()}`,
  });

  let sent = 0;
  let failed = 0;
  const expiredIds: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          jsonPayload,
          {
            TTL: 86_400,
            urgency: "high",
          },
        );
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        console.error(
          `[web-push] Fallo envio sub=${sub.id} status=${statusCode}`,
          err instanceof Error ? err.message : err,
        );
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        }
      }
    }),
  );

  if (expiredIds.length > 0) {
    const cleanupDb = hasAdminServiceRole()
      ? createAdminSupabaseClient()
      : await createServerSupabaseClient();
    await cleanupDb.from("push_subscriptions").delete().in("id", expiredIds);
  }

  return { sent, failed };
}
