import { NextResponse } from "next/server";
import { canAccessModule, getAuthContext } from "@/lib/security/auth-guard";
import { isLiveProviderApisEnabled } from "@/lib/adapters/providers";
import {
  getHexzAccount,
  getHexzBalance,
  getHexzHealth,
  getHexzKeyMetadata,
  HexzApiError,
} from "@/lib/adapters/hexz-recargas";

export async function GET() {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "apis")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const keyMeta = getHexzKeyMetadata();
  const liveEnabled = isLiveProviderApisEnabled();

  if (!keyMeta.configured) {
    return NextResponse.json({
      connected: false,
      liveEnabled,
      keyMeta,
      error: "Falta configurar HEXZ_API_KEY en las variables de entorno del servidor.",
    });
  }

  try {
    const [health, balance, account] = await Promise.all([
      getHexzHealth().catch(() => ({ status: "unknown" })),
      getHexzBalance(),
      getHexzAccount().catch(() => null),
    ]);

    return NextResponse.json({
      connected: true,
      liveEnabled,
      keyMeta,
      health,
      balance,
      account,
    });
  } catch (err) {
    if (err instanceof HexzApiError) {
      return NextResponse.json(
        {
          connected: false,
          liveEnabled,
          keyMeta,
          error: err.message,
          code: err.code,
          requestId: err.requestId,
        },
        { status: 200 },
      );
    }
    return NextResponse.json(
      {
        connected: false,
        liveEnabled,
        keyMeta,
        error: err instanceof Error ? err.message : "Error conectando con Hexz Recargas",
      },
      { status: 200 },
    );
  }
}
