import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SupportClient } from "@/components/whatsapp/support-client";
import { ActionButton } from "@/components/ui/action-button";

export default async function SoportePage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>;
}) {
  const { tag } = await searchParams;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-[var(--font-display)] text-3xl font-bold">Soporte Soul Store</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          {tag === "CLAVE_OLVIDADA"
            ? "Para asistencia con recuperación de clave (CLAVE_OLVIDADA), inicia sesión o crea una cuenta temporal para chatear con un operador."
            : "Inicia sesión para chatear en tiempo real con nuestro equipo de soporte."}
        </p>
        <div className="flex gap-3">
          <Link href="/login">
            <ActionButton variant="tactile">Iniciar Sesión</ActionButton>
          </Link>
          <Link href="/registro">
            <ActionButton variant="hairline">Crear Cuenta</ActionButton>
          </Link>
        </div>
      </main>
    );
  }

  const [{ data: profile }, { data: tags }, { data: tickets }] = await Promise.all([
    supabase.from("user_profiles").select("display_name").eq("user_id", user.id).maybeSingle(),
    supabase.from("support_tags").select("*").eq("is_active", true).order("sort_order"),
    supabase
      .from("support_tickets")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-6">
      <SupportClient
        user={{
          id: user.id,
          displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Usuario",
        }}
        tags={tags ?? []}
        initialTickets={tickets ?? []}
        preselectedTag={tag}
      />
    </main>
  );
}
