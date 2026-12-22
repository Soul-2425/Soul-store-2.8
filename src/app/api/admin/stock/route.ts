import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { canAccessModule, getAuthContext, recordAuditLog } from "@/lib/security/auth-guard";
import { encryptSensitiveText } from "@/lib/security/encryption";
import { addStockItemsSchema } from "@/lib/validators/schemas";

export async function GET(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "stock")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const { searchParams } = new URL(request.url);
  const nodeId = searchParams.get("catalogNodeId");

  const admin = createAdminSupabaseClient();
  let query = admin
    .from("stock_items")
    .select("id, catalog_node_id, status, delivered_order_number, delivered_at, notes, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  if (nodeId) {
    query = query.eq("catalog_node_id", nodeId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ items: data });
}

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "stock")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const parsed = addStockItemsSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload de stock inválido", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const admin = createAdminSupabaseClient();
  const rows = parsed.data.items.map((plainItem) => ({
    catalog_node_id: parsed.data.catalogNodeId,
    payload_encrypted: encryptSensitiveText(plainItem),
    status: "AVAILABLE" as const,
    notes: parsed.data.notes ?? null,
  }));

  const { data, error } = await admin
    .from("stock_items")
    .insert(rows)
    .select("id, catalog_node_id, status, created_at");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAuditLog({
    actorUserId: authCtx.userId,
    action: "ADD_STOCK_ITEMS",
    module: "stock",
    targetId: parsed.data.catalogNodeId,
    metadata: { insertedCount: data.length },
  });

  return NextResponse.json({ ok: true, inserted: data.length, items: data }, { status: 201 });
}
