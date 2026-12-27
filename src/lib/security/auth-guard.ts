import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import type { Database } from "@/lib/types/database.types";

export type UserProfileRow = Database["public"]["Tables"]["user_profiles"]["Row"];
export type ModeratorPermRow = Database["public"]["Tables"]["moderator_permissions"]["Row"];

export interface AuthContext {
  userId: string;
  email: string;
  profile: UserProfileRow;
  moderatorPermissions: ModeratorPermRow | null;
}

export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (!profile) return null;

  let moderatorPermissions: ModeratorPermRow | null = null;
  if (profile.base_role === "MODERATOR") {
    const { data: perms } = await supabase
      .from("moderator_permissions")
      .select("*")
      .eq("moderator_user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();
    moderatorPermissions = perms;
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    profile,
    moderatorPermissions,
  };
});

export function canAccessModule(ctx: AuthContext, moduleName: string): boolean {
  if (ctx.profile.base_role === "SUPER_ADMIN") return true;
  if (ctx.profile.base_role !== "MODERATOR") return false;
  if (!ctx.moderatorPermissions || !ctx.moderatorPermissions.is_active) return false;
  return ctx.moderatorPermissions.allowed_modules.includes(moduleName);
}

export function getClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return vercelIp;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return "127.0.0.1";
}

export async function recordAuditLog(params: {
  actorUserId: string | null;
  action: string;
  module: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!hasAdminServiceRole()) return;
  try {
    const admin = createAdminSupabaseClient();
    await admin.from("audit_logs").insert({
      actor_user_id: params.actorUserId,
      action: params.action,
      module: params.module,
      target_id: params.targetId ?? null,
      metadata: (params.metadata ?? {}) as Database["public"]["Tables"]["audit_logs"]["Insert"]["metadata"],
    });
  } catch {
    // Non-blocking audit logging
  }
}

export async function enforceRateLimit(
  key: string,
  maxHits: number,
  windowSeconds: number
): Promise<boolean> {
  if (!hasAdminServiceRole()) {
    console.error("[rate-limit] SUPABASE_SERVICE_ROLE_KEY ausente; bloqueando por seguridad.");
    return false;
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin.rpc("check_rate_limit", {
      p_key: key,
      p_max_hits: maxHits,
      p_window_seconds: windowSeconds,
    });

    if (error) {
      console.error("[rate-limit] Error ejecutando check_rate_limit:", error.message);
      return false;
    }

    return Boolean(data);
  } catch (err) {
    console.error("[rate-limit] Excepción inesperada:", err);
    return false;
  }
}
