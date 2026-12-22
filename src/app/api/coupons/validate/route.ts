import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/security/auth-guard";
import { hashCouponCode, isValidCouponFormat } from "@/lib/security/hmac";
import { validateCouponSchema } from "@/lib/validators/schemas";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const allowed = await enforceRateLimit(`coupons:validate:${ip}`, 20, 60);
  if (!allowed) {
    return NextResponse.json({ valid: false, error: "Demasiados intentos." }, { status: 429 });
  }

  const parsed = validateCouponSchema.safeParse(await request.json());
  if (!parsed.success || !isValidCouponFormat(parsed.data.code)) {
    return NextResponse.json(
      { valid: false, error: "El código debe comenzar con el prefijo obligatorio soul-." },
      { status: 400 }
    );
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ valid: false, error: "Servicio no configurado." }, { status: 500 });
  }

  const admin = createAdminSupabaseClient();
  const codeHash = hashCouponCode(parsed.data.code);

  const { data: coupon } = await admin
    .from("coupon_codes")
    .select("id, target_role, target_grade, benefit_type, discount_percent, max_uses, current_uses, expires_at, is_active")
    .eq("code_hash", codeHash)
    .maybeSingle();

  if (!coupon || !coupon.is_active) {
    return NextResponse.json({ valid: false, error: "Cupón inválido o inactivo." }, { status: 404 });
  }

  if (coupon.expires_at && new Date(coupon.expires_at) <= new Date()) {
    return NextResponse.json({ valid: false, error: "Este cupón ha expirado." }, { status: 410 });
  }

  if (coupon.max_uses && coupon.current_uses >= coupon.max_uses) {
    return NextResponse.json({ valid: false, error: "Este cupón alcanzó su límite de usos." }, { status: 410 });
  }

  return NextResponse.json({
    valid: true,
    coupon: {
      id: coupon.id,
      targetRole: coupon.target_role,
      targetGrade: coupon.target_grade,
      benefitType: coupon.benefit_type,
      discountPercent: coupon.discount_percent,
    },
  });
}
