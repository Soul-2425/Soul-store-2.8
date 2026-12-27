import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { enforceRateLimit, getClientIp } from "@/lib/security/auth-guard";
import { hashCouponCode, isValidCouponFormat } from "@/lib/security/hmac";

const applyReferralSchema = z.object({
  userId: z.string().uuid(),
  referralCode: z.string().trim().min(5).max(60),
});

const NEW_SIGNUP_WINDOW_MS = 5 * 60 * 1000; // 5 minutos tras signUp cuando requiere confirmación por correo

export async function POST(request: Request) {
  const ip = getClientIp(request);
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

  const supabase = await createServerSupabaseClient();
  const {
    data: { user: sessionUser },
  } = await supabase.auth.getUser();

  const admin = createAdminSupabaseClient();

  if (sessionUser) {
    if (sessionUser.id !== parsed.data.userId) {
      return NextResponse.json({ error: "No puedes vincular un código a otra cuenta." }, { status: 403 });
    }
  } else {
    const { data: targetUserRes, error: authLookupErr } = await admin.auth.admin.getUserById(
      parsed.data.userId
    );
    const createdAtMs = targetUserRes?.user?.created_at
      ? new Date(targetUserRes.user.created_at).getTime()
      : 0;
    const isFreshSignup = createdAtMs > 0 && Date.now() - createdAtMs <= NEW_SIGNUP_WINDOW_MS;

    if (authLookupErr || !isFreshSignup) {
      return NextResponse.json(
        { error: "Debes iniciar sesión para aplicar un código de referido." },
        { status: 401 }
      );
    }
  }

  const { data: targetProfile } = await admin
    .from("user_profiles")
    .select("user_id, linked_coupon_id")
    .eq("user_id", parsed.data.userId)
    .maybeSingle();

  if (!targetProfile) {
    return NextResponse.json({ error: "Perfil de usuario no encontrado." }, { status: 404 });
  }

  if (targetProfile.linked_coupon_id) {
    return NextResponse.json(
      { error: "Esta cuenta ya tiene un código de referido vinculado." },
      { status: 409 }
    );
  }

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

  const { data: consumed } = await admin.rpc("consume_coupon_use", {
    p_coupon_id: coupon.id,
  });

  if (!consumed) {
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

  return NextResponse.json({
    applied: true,
    benefitType: coupon.benefit_type,
    targetRole: coupon.target_role,
    targetGrade: coupon.target_grade,
    discountPercent: coupon.discount_percent,
  });
}
