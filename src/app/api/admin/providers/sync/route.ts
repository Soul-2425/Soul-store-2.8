import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { canAccessModule, getAuthContext, recordAuditLog } from "@/lib/security/auth-guard";
import { getProviderAdapter, isLiveProviderApisEnabled } from "@/lib/adapters/providers";

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "apis")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const body = (await request.json()) as { providerId?: string };
  if (!body.providerId) {
    return NextResponse.json({ error: "providerId es requerido" }, { status: 400 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const admin = createAdminSupabaseClient();
  const { data: provider } = await admin
    .from("api_providers")
    .select("*")
    .eq("id", body.providerId)
    .single();

  if (!provider) {
    return NextResponse.json({ error: "Proveedor no encontrado" }, { status: 404 });
  }

  const adapter = getProviderAdapter(provider.adapter_code);
  const products = await adapter.syncCatalog(provider.base_url);

  const upsertRows = products.map((p) => ({
    provider_id: provider.id,
    external_product_id: p.externalProductId,
    name: p.name,
    provider_cost: p.providerCost,
    required_fields: p.requiredFields as unknown as Record<string, never>,
    available_regions: p.availableRegions,
  }));

  const { data: synced, error } = await admin
    .from("provider_products")
    .upsert(upsertRows, { onConflict: "provider_id,external_product_id" })
    .select("*");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await admin
    .from("api_providers")
    .update({ last_synced_at: new Date().toISOString() })
    .eq("id", provider.id);

  await recordAuditLog({
    actorUserId: authCtx.userId,
    action: "SYNC_PROVIDER_CATALOG",
    module: "apis",
    targetId: provider.id,
    metadata: { syncedCount: synced.length, liveMode: isLiveProviderApisEnabled() },
  });

  return NextResponse.json({
    ok: true,
    liveMode: isLiveProviderApisEnabled(),
    syncedCount: synced.length,
    products: synced,
  });
}
