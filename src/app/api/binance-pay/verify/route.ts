import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { enforceRateLimit, getAuthContext } from "@/lib/security/auth-guard";
import { verifyBinancePaySchema } from "@/lib/validators/schemas";
import {
  BINANCE_FRIENDLY_MESSAGES,
  verifyBinancePayTransaction,
} from "@/lib/adapters/binance-pay";
import { executeAutoFulfillment } from "@/lib/services/fulfillment";

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx) {
    return NextResponse.json({ error: "Debes iniciar sesión para verificar pagos." }, { status: 401 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const allowed = await enforceRateLimit(`binance:verify:${authCtx.userId}`, 12, 60);
  if (!allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos de verificación. Espera un momento." },
      { status: 429 }
    );
  }

  const parsed = verifyBinancePaySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        verified: false,
        code: "INVALID_ID_FORMAT",
        userMessage: BINANCE_FRIENDLY_MESSAGES.INVALID_ID_FORMAT,
      },
      { status: 400 }
    );
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const admin = createAdminSupabaseClient();
  const { data: bpConfig } = await admin
    .from("binance_pay_config")
    .select("*")
    .eq("id", 1)
    .single();

  if (!bpConfig) {
    return NextResponse.json({ error: "Configuración Binance Pay no encontrada." }, { status: 404 });
  }

  const isStaffSandbox =
    parsed.data.sandboxMode && ["SUPER_ADMIN", "MODERATOR"].includes(authCtx.profile.base_role);

  if (!bpConfig.is_enabled && !isStaffSandbox) {
    return NextResponse.json(
      {
        verified: false,
        code: "LIVE_API_LOCKED",
        userMessage: BINANCE_FRIENDLY_MESSAGES.LIVE_API_LOCKED,
      },
      { status: 503 }
    );
  }

  const verification = await verifyBinancePayTransaction({
    transactionId: parsed.data.transactionId,
    expectedAmountUsd: parsed.data.expectedAmountUsd,
    acceptedCurrency: bpConfig.accepted_currency,
    toleranceCents: bpConfig.amount_tolerance_cents,
    sandboxMode: isStaffSandbox,
  });

  if (!verification.verified) {
    return NextResponse.json(verification, { status: 422 });
  }

  const { data: redeemData, error: redeemErr } = await admin.rpc("redeem_binance_tx", {
    p_tx_id: parsed.data.transactionId.trim(),
    p_flow_type: parsed.data.flowType,
    p_order_number: parsed.data.orderNumber ?? "",
    p_user_id: authCtx.userId,
    p_amount_detected: verification.detectedAmount ?? parsed.data.expectedAmountUsd,
    p_currency: verification.detectedCurrency ?? bpConfig.accepted_currency,
    p_source_type: parsed.data.sourceType,
    p_client_ip: ip,
    p_raw_metadata: (verification.rawMetadata ?? {}) as Record<string, never>,
  });

  const redeemRow = Array.isArray(redeemData) ? redeemData[0] : null;
  if (redeemErr || !redeemRow?.redeemed) {
    return NextResponse.json(
      {
        verified: false,
        code: "ALREADY_REDEEMED",
        userMessage: BINANCE_FRIENDLY_MESSAGES.ALREADY_REDEEMED,
      },
      { status: 409 }
    );
  }

  let fulfillment = null;
  if (parsed.data.flowType === "ORDER_CHECKOUT" && parsed.data.orderNumber) {
    await admin
      .from("orders")
      .update({
        status: "PROCESSING",
        is_auto_verified: true,
        payment_reference: parsed.data.transactionId.trim(),
      })
      .eq("order_number", parsed.data.orderNumber);

    fulfillment = await executeAutoFulfillment(parsed.data.orderNumber);
  }

  return NextResponse.json({
    verified: true,
    userMessage: verification.userMessage,
    detectedAmount: verification.detectedAmount,
    detectedCurrency: verification.detectedCurrency,
    newBalanceUsd: redeemRow.new_balance_usd,
    fulfillment,
  });
}
