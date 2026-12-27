import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { getAuthContext, recordAuditLog } from "@/lib/security/auth-guard";

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  displayName: z.string().trim().min(1).max(120),
  email: z.string().trim().email().optional(),
  whatsapp: z.string().trim().max(40).nullable().optional(),
  nickname: z.string().trim().max(60).nullable().optional(),
  countryCode: z.string().trim().max(10).nullable().optional(),
  age: z.number().int().min(13).max(120).nullable().optional(),
  baseRole: z.enum(["CUSTOMER", "RESELLER", "MODERATOR", "SUPER_ADMIN"]),
  tierGrade: z.enum(["GRADE_4", "GRADE_3", "GRADE_2", "GRADE_1", "SPECIAL"]),
  fixedPriceEnabled: z.boolean().optional(),
  newPassword: z.string().min(6).max(128).optional(),
});

export async function GET() {
  const authCtx = await getAuthContext();
  if (!authCtx || authCtx.profile.base_role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const admin = createAdminSupabaseClient();
  const [{ data: profiles, error: profErr }, authListRes] = await Promise.all([
    admin
      .from("user_profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 500 });
  }

  const emailById = new Map<string, string>();
  for (const u of authListRes.data?.users ?? []) {
    if (u.id && u.email) {
      emailById.set(u.id, u.email);
    }
  }

  const users = (profiles ?? []).map((p) => ({
    ...p,
    email: emailById.get(p.user_id) ?? "",
  }));

  return NextResponse.json({ users });
}

export async function PATCH(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx || authCtx.profile.base_role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Solo SUPER_ADMIN puede editar usuarios." }, { status: 403 });
  }

  if (!hasAdminServiceRole()) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY requerida" }, { status: 500 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos de usuario inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = createAdminSupabaseClient();

  // 1. Actualizar email o contraseña en auth.users si fueron proporcionados
  const authUpdates: { email?: string; email_confirm?: boolean; password?: string; user_metadata?: Record<string, unknown> } = {};
  if (input.email) {
    const { data: currentAuth } = await admin.auth.admin.getUserById(input.userId);
    if (currentAuth?.user?.email && currentAuth.user.email.toLowerCase() !== input.email.toLowerCase()) {
      authUpdates.email = input.email;
      authUpdates.email_confirm = true;
    }
  }
  if (input.newPassword) {
    authUpdates.password = input.newPassword;
  }

  if (Object.keys(authUpdates).length > 0) {
    const { error: authErr } = await admin.auth.admin.updateUserById(input.userId, authUpdates);
    if (authErr) {
      return NextResponse.json(
        { error: `Error actualizando credenciales de acceso: ${authErr.message}` },
        { status: 400 }
      );
    }
  }

  // 2. Actualizar perfil en user_profiles
  const { data: updated, error: profErr } = await admin
    .from("user_profiles")
    .update({
      display_name: input.displayName,
      whatsapp: input.whatsapp || null,
      nickname: input.nickname || null,
      country_code: input.countryCode ? input.countryCode.toUpperCase() : null,
      age: input.age ?? null,
      base_role: input.baseRole,
      tier_grade: input.tierGrade,
      fixed_price_enabled: input.fixedPriceEnabled ?? false,
      assigned_by_admin_id: authCtx.userId,
    })
    .eq("user_id", input.userId)
    .select("*")
    .single();

  if (profErr || !updated) {
    return NextResponse.json(
      { error: profErr?.message ?? "No se pudo actualizar el perfil." },
      { status: 500 }
    );
  }

  await recordAuditLog({
    actorUserId: authCtx.userId,
    action: "UPDATE_USER_ACCOUNT",
    module: "roles",
    targetId: input.userId,
    metadata: {
      baseRole: input.baseRole,
      tierGrade: input.tierGrade,
      emailChanged: Boolean(authUpdates.email),
      passwordReset: Boolean(authUpdates.password),
    },
  });

  return NextResponse.json({
    ok: true,
    user: {
      ...updated,
      email: input.email ?? "",
    },
  });
}
