import Link from "next/link";
import { Award, Mail, MessageCircle, Shield, User } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ActionButton } from "@/components/ui/action-button";

export default async function PerfilPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-[var(--font-display)] text-3xl font-bold">Mi Perfil</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Inicia sesión para consultar tus datos de cuenta, rol y rango actual.
        </p>
        <Link href="/login">
          <ActionButton variant="tactile">Iniciar Sesión</ActionButton>
        </Link>
      </main>
    );
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const isStaff = profile && ["SUPER_ADMIN", "MODERATOR"].includes(profile.base_role);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center border border-[var(--border-strong)] bg-[var(--accent-primary)] text-[var(--ink-primary)]">
              <User className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                {profile?.display_name ?? "Usuario"}
              </h1>
              <p className="flex items-center gap-1.5 font-mono text-xs text-[var(--ink-muted)]">
                <Mail className="h-3.5 w-3.5" />
                <span>{user.email}</span>
              </p>
            </div>
          </div>

          <div className="border border-[var(--accent-yellow)] bg-[var(--surface-base)] px-3.5 py-2 text-right">
            <span className="flex items-center justify-end gap-1 font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              <Award className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
              <span>Rango Actual</span>
            </span>
            <p className="font-mono text-sm font-bold text-[var(--accent-yellow)]">
              {profile?.base_role ?? "CUSTOMER"} · {profile?.tier_grade ?? "GRADE_4"}
            </p>
          </div>
        </div>

        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
            <dt className="flex items-center gap-1.5 font-mono text-xs uppercase text-[var(--ink-muted)]">
              <MessageCircle className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
              <span>WhatsApp</span>
            </dt>
            <dd className="mt-1 font-mono text-[var(--ink-primary)]">
              {profile?.whatsapp || "No registrado"}
            </dd>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
            <dt className="font-mono text-xs uppercase text-[var(--ink-muted)]">Nickname</dt>
            <dd className="mt-1 text-[var(--ink-primary)]">
              {profile?.nickname || "No registrado"}
            </dd>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
            <dt className="font-mono text-xs uppercase text-[var(--ink-muted)]">País</dt>
            <dd className="mt-1 font-mono text-[var(--ink-primary)]">
              {profile?.country_code || "No especificado"}
            </dd>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
            <dt className="font-mono text-xs uppercase text-[var(--ink-muted)]">Edad</dt>
            <dd className="mt-1 font-mono tabular-nums text-[var(--ink-primary)]">
              {profile?.age ?? "No especificada"}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border-hairline)] pt-5">
          {isStaff && (
            <Link href="/admin">
              <ActionButton variant="urban">
                <Shield className="h-4 w-4" />
                <span>Ir al Panel Admin</span>
              </ActionButton>
            </Link>
          )}
          <Link href="/billetera">
            <ActionButton variant="highlight">Ver Billetera</ActionButton>
          </Link>
          <Link href="/notificaciones">
            <ActionButton variant="hairline">Mis Notificaciones</ActionButton>
          </Link>
        </div>
      </div>
    </main>
  );
}
