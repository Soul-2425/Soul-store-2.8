import { NextResponse } from "next/server";
import { canAccessModule, getAuthContext } from "@/lib/security/auth-guard";
import { HexzApiError, validateHexzPlayer } from "@/lib/adapters/hexz-recargas";

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "apis")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const body = (await request.json()) as {
    product_id?: string;
    game?: string;
    player_id?: string;
    zone?: string;
  };

  if (!body.player_id?.trim()) {
    return NextResponse.json({ error: "player_id es requerido" }, { status: 400 });
  }

  try {
    const result = await validateHexzPlayer({
      product_id: body.product_id?.trim() || undefined,
      game: body.game?.trim() || undefined,
      player_id: body.player_id.trim(),
      zone: body.zone?.trim() || undefined,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    if (err instanceof HexzApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, requestId: err.requestId },
        { status: err.status >= 400 && err.status < 600 ? err.status : 502 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error validando jugador" },
      { status: 500 },
    );
  }
}
