import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { safeEqual } from "@/lib/security/hmac";
import { fetchBinanceP2POffers, normalizeP2PFilters } from "@/lib/binance/p2p";

async function handleSync(request: Request) {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  if (!cronSecret || !token || !safeEqual(token, cronSecret)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY requerida para cron P2P" },
      { status: 500 }
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: config } = await admin
    .from("p2p_price_config")
    .select("*")
    .eq("id", 1)
    .single();

  if (!config) {
    return NextResponse.json({ error: "Fila p2p_price_config (id=1) no encontrada" }, { status: 404 });
  }

  if (!config.modo_automatico) {
    return NextResponse.json({
      skipped: true,
      reason: "Suiche en modo manual (modo_automatico = false)",
      config,
    });
  }

  try {
    const rawFilters = (config as { filters_json?: unknown }).filters_json;
    const filters = normalizeP2PFilters(rawFilters);

    const [vesResult, mxnResult] = await Promise.all([
      fetchBinanceP2POffers("VES", filters.VES),
      fetchBinanceP2POffers("MXN", filters.MXN),
    ]);

    const now = new Date().toISOString();
    const { data: updated, error } = await admin
      .from("p2p_price_config")
      .update({
        tasa_ves: vesResult.finalPriceWithMargin,
        tasa_mxn: mxnResult.finalPriceWithMargin,
        ultima_actualizacion: now,
      })
      .eq("id", 1)
      .select("*")
      .single();

    if (error) throw error;

    await Promise.all([
      admin
        .from("currencies")
        .update({ exchange_rate_to_usd: vesResult.finalPriceWithMargin })
        .eq("code", "VES"),
      admin
        .from("currencies")
        .update({ exchange_rate_to_usd: mxnResult.finalPriceWithMargin })
        .eq("code", "MXN"),
    ]);

    revalidateTag("store-public", { expire: 0 });

    return NextResponse.json({ ok: true, updated, vesResult, mxnResult });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error sincronizando Binance P2P" },
      { status: 502 }
    );
  }
}

export async function GET(request: Request) {
  return handleSync(request);
}

export async function POST(request: Request) {
  return handleSync(request);
}
