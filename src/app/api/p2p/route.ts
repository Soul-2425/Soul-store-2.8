import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { canAccessModule, getAuthContext, recordAuditLog } from "@/lib/security/auth-guard";
import {
  fetchBinanceP2POffers,
  normalizeP2PFilters,
  type BinanceP2PAllFilters,
} from "@/lib/binance/p2p";
import type { Database } from "@/lib/types/database.types";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("p2p_price_config")
    .select("*")
    .eq("id", 1)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    config: {
      ...data,
      filters_json: normalizeP2PFilters((data as { filters_json?: unknown }).filters_json),
    },
  });
}

export async function PATCH(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "p2p")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const body = (await request.json()) as {
    modo_automatico?: boolean;
    tasa_ves?: number;
    tasa_mxn?: number;
    filters_json?: BinanceP2PAllFilters;
  };

  if (typeof body.modo_automatico !== "boolean") {
    return NextResponse.json({ error: "modo_automatico es requerido" }, { status: 400 });
  }

  const db = hasAdminServiceRole()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  const patch: Record<string, unknown> = {
    modo_automatico: body.modo_automatico,
    ultima_actualizacion: new Date().toISOString(),
  };

  if (body.filters_json) {
    patch.filters_json = normalizeP2PFilters(body.filters_json);
  }

  if (!body.modo_automatico) {
    if (typeof body.tasa_ves === "number" && body.tasa_ves > 0) patch.tasa_ves = body.tasa_ves;
    if (typeof body.tasa_mxn === "number" && body.tasa_mxn > 0) patch.tasa_mxn = body.tasa_mxn;
  }

  const { data, error } = await db
    .from("p2p_price_config")
    .update(patch as Database["public"]["Tables"]["p2p_price_config"]["Update"])
    .eq("id", 1)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!body.modo_automatico) {
    if (typeof body.tasa_ves === "number" && body.tasa_ves > 0) {
      await db.from("currencies").update({ exchange_rate_to_usd: body.tasa_ves }).eq("code", "VES");
    }
    if (typeof body.tasa_mxn === "number" && body.tasa_mxn > 0) {
      await db.from("currencies").update({ exchange_rate_to_usd: body.tasa_mxn }).eq("code", "MXN");
    }
  }

  await recordAuditLog({
    actorUserId: authCtx.userId,
    action: "UPDATE_P2P_CONFIG",
    module: "p2p",
    targetId: "1",
    metadata: patch,
  });

  revalidateTag("store-public", { expire: 0 });

  return NextResponse.json({ ok: true, config: data });
}

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "p2p")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    filters_json?: BinanceP2PAllFilters;
    applyToDb?: boolean;
  };

  const db = hasAdminServiceRole()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  const { data: current } = await db
    .from("p2p_price_config")
    .select("*")
    .eq("id", 1)
    .single();

  const filters = normalizeP2PFilters(
    body.filters_json ?? (current as { filters_json?: unknown } | null)?.filters_json
  );

  try {
    const [vesResult, mxnResult] = await Promise.all([
      fetchBinanceP2POffers("VES", filters.VES),
      fetchBinanceP2POffers("MXN", filters.MXN),
    ]);

    let updatedConfig = current;
    if (body.applyToDb !== false) {
      const now = new Date().toISOString();
      const { data: updated, error } = await db
        .from("p2p_price_config")
        .update({
          tasa_ves: vesResult.finalPriceWithMargin,
          tasa_mxn: mxnResult.finalPriceWithMargin,
          ultima_actualizacion: now,
          ...( { filters_json: filters } as Record<string, unknown> ),
        } as Database["public"]["Tables"]["p2p_price_config"]["Update"])
        .eq("id", 1)
        .select("*")
        .single();

      if (error) throw error;
      updatedConfig = updated;

      await Promise.all([
        db
          .from("currencies")
          .update({ exchange_rate_to_usd: vesResult.finalPriceWithMargin })
          .eq("code", "VES"),
        db
          .from("currencies")
          .update({ exchange_rate_to_usd: mxnResult.finalPriceWithMargin })
          .eq("code", "MXN"),
      ]);

      revalidateTag("store-public", { expire: 0 });
    }

    return NextResponse.json({
      ok: true,
      config: updatedConfig,
      vesResult,
      mxnResult,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No se pudo consultar Binance P2P" },
      { status: 502 }
    );
  }
}
