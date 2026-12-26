import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sendWebPushToUser } from "@/lib/services/web-push";

export async function POST() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
  }

  const result = await sendWebPushToUser(user.id, {
    title: "Soul Store · Notificaciones Activas",
    body: "¡Listo! Así te llegarán los nuevos pedidos y alertas directo a tu teléfono.",
    url: "/notificaciones",
    tag: "soul-store-test",
  });

  if (result.sent === 0) {
    return NextResponse.json(
      {
        error:
          "No se encontró ninguna suscripción activa para este dispositivo (o faltan claves VAPID en el servidor).",
      },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, ...result });
}
