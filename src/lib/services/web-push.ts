import * as webpush from "web-push";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";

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

export async function sendWebPushToUser(
  userId: string,
  payload: WebPushPayload,
): Promise<{ sent: number; failed: number }> {
  if (!ensureVapidConfigured() || !hasAdminServiceRole()) {
    return { sent: 0, failed: 0 };
  }

  const admin = createAdminSupabaseClient();
  const { data: subs, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);

  if (error || !subs || subs.length === 0) {
    if (error) {
      console.error("[web-push] Error leyendo suscripciones:", error.message);
    }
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
    await admin.from("push_subscriptions").delete().in("id", expiredIds);
  }

  return { sent, failed };
}
