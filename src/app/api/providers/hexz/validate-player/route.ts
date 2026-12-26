import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/auth-guard";
import { HexzApiError, validateHexzPlayer } from "@/lib/adapters/hexz-recargas";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const allowed = await enforceRateLimit(`hexz:validate-player:${ip}`, 20, 60);
    if (!allowed) {
      return NextResponse.json(
        { error: "Demasiadas validaciones seguidas. Espera unos segundos." },
        { status: 429 },
      );
    }

    const body = (await request.json()) as {
      catalogNodeId?: string;
      playerId?: string;
      zone?: string;
    };

    const playerId = body.playerId?.trim();
    if (!body.catalogNodeId || !playerId) {
      return NextResponse.json(
        { error: "Ingresa el ID de jugador antes de validar." },
        { status: 400 },
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data: node } = await supabase
      .from("catalog_nodes")
      .select("id, provider_id, external_provider_sku")
      .eq("id", body.catalogNodeId)
      .eq("is_active", true)
      .maybeSingle();

    if (!node?.external_provider_sku) {
      return NextResponse.json(
        { error: "Este producto no tiene validación automática de ID configurada." },
        { status: 400 },
      );
    }

    const result = await validateHexzPlayer({
      product_id: node.external_provider_sku,
      player_id: playerId,
      zone: body.zone?.trim() || undefined,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    if (err instanceof HexzApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status >= 400 && err.status < 600 ? err.status : 502 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No se pudo validar el ID en este momento." },
      { status: 500 },
    );
  }
}
