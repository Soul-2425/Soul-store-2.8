import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { canAccessModule, getAuthContext, recordAuditLog } from "@/lib/security/auth-guard";
import { runSandboxTestSchema } from "@/lib/validators/schemas";
import { verifyBinancePayTransaction } from "@/lib/adapters/binance-pay";
import { getProviderAdapter } from "@/lib/adapters/providers";

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "laboratorio")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const parsed = runSandboxTestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload de laboratorio inválido", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const start = Date.now();
  const input = parsed.data;
  const admin = createAdminSupabaseClient();

  let step1Status: "PENDING" | "PASSED" | "FAILED" = "PENDING";
  let step2Status: "PENDING" | "PASSED" | "FAILED" | "SKIPPED" = "SKIPPED";
  const logs: Record<string, unknown> = {};

  if (input.testType === "PAYMENT_VERIFIER_ONLY" || input.testType === "SYNC_PAYMENT_TO_API") {
    const txId = String(input.testInputPayload.transactionId ?? "SIM-OK-12345678");
    const expectedUsd = Number(input.testInputPayload.expectedAmountUsd ?? 5);

    const payRes = await verifyBinancePayTransaction({
      transactionId: txId,
      expectedAmountUsd: expectedUsd,
      acceptedCurrency: "USDT",
      toleranceCents: 0.01,
      sandboxMode: true,
    });

    step1Status = payRes.verified ? "PASSED" : "FAILED";
    logs.paymentVerifier = payRes;
  }

  if (input.testType === "API_ONLY" || (input.testType === "SYNC_PAYMENT_TO_API" && step1Status === "PASSED")) {
    const adapter = getProviderAdapter("MOCK_SANDBOX");
    const apiRes = await adapter.fulfillOrder("https://sandbox.local", {
      orderNumber: `SBX-${Date.now()}`,
      externalSku: String(input.testInputPayload.externalSku ?? "MOCK-FF-100"),
      serviceCredentials: input.testInputPayload,
    });

    if (input.testType === "API_ONLY") {
      step1Status = apiRes.success ? "PASSED" : "FAILED";
      step2Status = "SKIPPED";
    } else {
      step2Status = apiRes.success ? "PASSED" : "FAILED";
    }
    logs.apiProvider = apiRes;
  }

  const overallStatus: "PASSED" | "FAILED" =
    step1Status === "PASSED" && (step2Status === "PASSED" || step2Status === "SKIPPED")
      ? "PASSED"
      : "FAILED";

  const latencyMs = Date.now() - start;

  const { data: runRow } = await admin
    .from("sandbox_test_runs")
    .insert({
      test_type: input.testType,
      payment_verifier_code: input.paymentVerifierCode ?? null,
      catalog_node_id: input.catalogNodeId ?? null,
      provider_id: input.providerId ?? null,
      test_input_payload: input.testInputPayload as Record<string, never>,
      step1_status: step1Status,
      step2_status: step2Status,
      response_log: logs as Record<string, never>,
      latency_ms: latencyMs,
      overall_status: overallStatus,
      executed_by_user_id: authCtx.userId,
    })
    .select("*")
    .single();

  if (overallStatus === "PASSED" && input.catalogNodeId) {
    await admin
      .from("catalog_nodes")
      .update({ is_tested_in_sandbox: true })
      .eq("id", input.catalogNodeId);
  }

  await recordAuditLog({
    actorUserId: authCtx.userId,
    action: "RUN_SANDBOX_TEST",
    module: "laboratorio",
    targetId: runRow?.id,
    metadata: { testType: input.testType, overallStatus, latencyMs },
  });

  return NextResponse.json({ ok: true, run: runRow });
}
