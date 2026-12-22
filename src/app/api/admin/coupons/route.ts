import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { canAccessModule, getAuthContext, recordAuditLog } from "@/lib/security/auth-guard";
import { buildCouponHint, hashCouponCode, isValidCouponFormat } from "@/lib/security/hmac";
import { createCouponSchema } from "@/lib/validators/schemas";

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || !canAccessModule(authCtx, "cupones")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const parsed = createCouponSchema.safeParse(await request.json());
  if (!parsed.success || !isValidCouponFormat(parsed.data.code)) {
    return NextResponse.json(
      { error: "Cupón inválido. Debe usar el prefijo soul- seguido de 3-40 caracteres alfanuméricos." },
      { status: 400 }
    );
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const admin = createAdminSupabaseClient();
  const codeHash = hashCouponCode(parsed.data.code);
  const codeHint = buildCouponHint(parsed.data.code);

  const { data, error } = await admin
    .from("coupon_codes")
    .insert({
      code_hash: codeHash,
      code_hint: codeHint,
      target_role: parsed.data.targetRole,
      target_grade: parsed.data.targetGrade,
      benefit_type: parsed.data.benefitType,
      discount_percent: parsed.data.discountPercent ?? null,
      max_uses: parsed.data.maxUses ?? null,
      expires_at: parsed.data.expiresAt ?? null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  await recordAuditLog({
    actorUserId: authCtx.userId,
    action: "CREATE_COUPON",
    module: "cupones",
    targetId: data.id,
    metadata: { codeHint, benefitType: data.benefit_type },
  });

  return NextResponse.json({ ok: true, coupon: data }, { status: 201 });
}
