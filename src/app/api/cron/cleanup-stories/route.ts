import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { safeEqual } from "@/lib/security/hmac";

async function handleCleanup(request: Request) {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  if (!cronSecret || !token || !safeEqual(token, cronSecret)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const admin = createAdminSupabaseClient();
  const nowIso = new Date().toISOString();

  const { data: expired, error } = await admin
    .from("admin_stories")
    .select("id, media_key")
    .lte("expires_at", nowIso);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!expired || expired.length === 0) {
    return NextResponse.json({ ok: true, removed: 0 });
  }

  const mediaKeys = expired.map((s) => s.media_key).filter(Boolean);
  if (mediaKeys.length > 0) {
    await admin.storage.from("social-stories").remove(mediaKeys);
  }

  const ids = expired.map((s) => s.id);
  await admin.from("admin_stories").delete().in("id", ids);

  return NextResponse.json({ ok: true, removed: ids.length });
}

export async function GET(request: Request) {
  return handleCleanup(request);
}

export async function POST(request: Request) {
  return handleCleanup(request);
}
