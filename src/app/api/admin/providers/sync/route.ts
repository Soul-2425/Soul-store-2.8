import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { canAccessModule, getAuthContext, recordAuditLog } from "@/lib/security/auth-guard";
import { getProviderAdapter, isLiveProviderApisEnabled } from "@/lib/adapters/providers";
import { HexzApiError } from "@/lib/adapters/hexz-recargas";

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "apis")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const body = (await request.json()) as { providerId?: string };
  if (!body.providerId) {
    return NextResponse.json({ error: "providerId es requerido" }, { status: 400 });
  }

  const db = hasAdminServiceRole()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  const { data: provider } = await db
    .from("api_providers")
    .select("*")
    .eq("id", body.providerId)
    .single();

  if (!provider) {
    return NextResponse.json({ error: "Proveedor no encontrado" }, { status: 404 });
  }

  try {
    const adapter = getProviderAdapter(provider.adapter_code);
    const products = await adapter.syncCatalog(provider.base_url);

    const upsertRows = products.map((p) => ({
      provider_id: provider.id,
      external_product_id: p.externalProductId,
      name: p.name,
      provider_cost: p.providerCost,
      required_fields: p.requiredFields as unknown as Record<string, never>,
      available_regions: p.availableRegions,
      game_id: p.gameId ?? null,
      game_name: p.gameName ?? null,
      section: p.section ?? null,
      in_stock: p.inStock ?? true,
      provider_status: p.providerStatus ?? "available",
      list_price: p.listPrice ?? null,
      store_price: p.storePrice ?? null,
    }));

    // Upsert por lotes de 100 para catálogos grandes
    let totalSynced = 0;
    const chunkSize = 100;
    for (let i = 0; i < upsertRows.length; i += chunkSize) {
      const chunk = upsertRows.slice(i, i + chunkSize);
      const { data: synced, error } = await db
        .from("provider_products")
        .upsert(chunk, { onConflict: "provider_id,external_product_id" })
        .select("id");

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      totalSynced += synced?.length ?? chunk.length;
    }

    await db
      .from("api_providers")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", provider.id);

    await recordAuditLog({
      actorUserId: authCtx.userId,
      action: "SYNC_PROVIDER_CATALOG",
      module: "apis",
      targetId: provider.id,
      metadata: {
        adapter: adapter.code,
        syncedCount: totalSynced,
        liveMode: isLiveProviderApisEnabled(),
      },
    });

    revalidateTag("catalog-public", { expire: 0 });

    return NextResponse.json({
      ok: true,
      adapter: adapter.code,
      liveMode: isLiveProviderApisEnabled(),
      syncedCount: totalSynced,
    });
  } catch (err) {
    if (err instanceof HexzApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, requestId: err.requestId },
        { status: err.status >= 400 && err.status < 600 ? err.status : 502 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error sincronizando catálogo" },
      { status: 500 },
    );
  }
}
