import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/security/auth-guard";
import { hashCouponCode, isValidCouponFormat } from "@/lib/security/hmac";

const applyReferralSchema = z.object({
  userId: z.string().uuid(),
  referralCode: z.string().trim().min(5).max(60),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const allowed = await enforceRateLimit(`auth:referral:${ip}`, 10, 60);
  if (!allowed) {
    return NextResponse.json({ error: "Demasiados intentos." }, { status: 429 });
  }

  const parsed = applyReferralSchema.safeParse(await request.json());
  if (!parsed.success || !isValidCouponFormat(parsed.data.referralCode)) {
    return NextResponse.json(
      { error: "Código de referido inválido (debe iniciar con soul-)." },
      { status: 400 }
    );
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json(
      {
        applied: false,
        pendingServerKey: true,
        message: "Código guardado en metadatos; activa SUPABASE_SERVICE_ROLE_KEY para vinculación automática.",
      },
      { status: 202 }
    );
  }

  const admin = createAdminSupabaseClient();
  const codeHash = hashCouponCode(parsed.data.referralCode);

  const { data: coupon } = await admin
    .from("coupon_codes")
    .select("*")
    .eq("code_hash", codeHash)
    .eq("is_active", true)
    .maybeSingle();

  if (!coupon) {
    return NextResponse.json({ error: "Código de referido no encontrado o inactivo." }, { status: 404 });
  }

  if (coupon.expires_at && new Date(coupon.expires_at) <= new Date()) {
    return NextResponse.json({ error: "El código de referido ha expirado." }, { status: 410 });
  }

  if (coupon.max_uses && coupon.current_uses >= coupon.max_uses) {
    return NextResponse.json({ error: "Este código alcanzó su límite de usos." }, { status: 410 });
  }

  const { error: updateErr } = await admin
    .from("user_profiles")
    .update({
      linked_coupon_id: coupon.id,
      base_role: coupon.target_role,
      tier_grade: coupon.target_grade,
      fixed_price_enabled: coupon.benefit_type === "FIXED_PRICE_PERMANENT",
    })
    .eq("user_id", parsed.data.userId)
    .is("linked_coupon_id", null);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  await admin
    .from("coupon_codes")
    .update({ current_uses: coupon.current_uses + 1 })
    .eq("id", coupon.id);

  return NextResponse.json({
    applied: true,
    benefitType: coupon.benefit_type,
    targetRole: coupon.target_role,
    targetGrade: coupon.target_grade,
    discountPercent: coupon.discount_percent,
  });
}
