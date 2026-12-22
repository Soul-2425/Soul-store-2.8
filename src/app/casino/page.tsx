import Link from "next/link";
import { Lock } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CasinoClient } from "@/components/casino/casino-client";
import { ActionButton } from "@/components/ui/action-button";

export const metadata = {
  title: "Casino Soul",
};

export default async function CasinoSoulPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [
    { data: configs },
    { data: prizes },
    { data: rifas },
    { data: boletos },
    { data: misiones },
    { data: paymentMethods },
    { data: currencies },
  ] = await Promise.all([
    supabase.from("config_economia").select("*"),
    supabase
      .from("casino_premios")
      .select("*")
      .eq("juego", "ruleta")
      .eq("activo", true)
      .order("sort_order")
      .order("id"),
    supabase.from("rifas").select("*").order("fecha_cierre", { ascending: true }),
    supabase.from("rifa_boletos").select("*"),
    supabase.from("casino_misiones").select("*").eq("activa", true),
    supabase.from("payment_methods").select("*").eq("is_active", true),
    supabase.from("currencies").select("*").eq("is_active", true),
  ]);

  const cfgMap = new Map<string, number>();
  for (const c of configs ?? []) {
    cfgMap.set(c.clave, c.valor_entero ?? 0);
  }

  const casinoPublico = (cfgMap.get("casino_publico") ?? 0) === 1;

  let profile: {
    display_name: string;
    base_role: string;
    soul_bits: number;
    soul_bits_bono: number;
    racha_dia: number;
  } | null = null;
  let soulCoinsUsd = 0;

  if (user) {
    const [{ data: p }, { data: w }] = await Promise.all([
      supabase
        .from("user_profiles")
        .select("display_name, base_role, soul_bits, soul_bits_bono, racha_dia")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.from("wallet_balances").select("balance_usd").eq("user_id", user.id).maybeSingle(),
    ]);
    profile = p;
    soulCoinsUsd = Number(w?.balance_usd ?? 0);
  }

  const isSuperAdmin = profile?.base_role === "SUPER_ADMIN";

  // Si el suiche público está apagado y el usuario no es SUPER_ADMIN, mostrar pantalla cerrada
  if (!casinoPublico && !isSuperAdmin) {
    return (
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
        <Lock className="h-10 w-10 text-[var(--accent-yellow)]" />
        <h1 className="font-[var(--font-display)] text-3xl font-bold">Casino Soul</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Esta sección está temporalmente cerrada o en preparación. ¡Vuelve pronto!
        </p>
        <Link href="/">
          <ActionButton variant="tactile">Volver a la Tienda</ActionButton>
        </Link>
      </main>
    );
  }

  const streakRewardsCents = [1, 2, 3, 4, 5, 6, 7].map(
    (d) => cfgMap.get(`racha_dia_${d}`) ?? d * 5
  );

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-10 sm:px-6">
      <CasinoClient
        userId={user?.id ?? null}
        userName={profile?.display_name ?? user?.email?.split("@")[0] ?? "Cliente"}
        initialSb={profile?.soul_bits ?? 0}
        initialBono={profile?.soul_bits_bono ?? 0}
        initialCoinsUsd={soulCoinsUsd}
        initialRachaDia={profile?.racha_dia ?? 0}
        isHiddenPreview={!casinoPublico && isSuperAdmin}
        costs={{
          ruleta: cfgMap.get("costo_giro_ruleta") ?? 25,
          raspadito: cfgMap.get("costo_raspadito") ?? 20,
          bronce: cfgMap.get("costo_caja_bronce") ?? 50,
          plata: cfgMap.get("costo_caja_plata") ?? 150,
          oro: cfgMap.get("costo_caja_oro") ?? 500,
        }}
        streakRewardsCents={streakRewardsCents}
        roulettePrizes={prizes ?? []}
        rifas={rifas ?? []}
        boletos={boletos ?? []}
        misiones={misiones ?? []}
        ranking={[]}
        paymentMethods={paymentMethods ?? []}
        currencies={currencies ?? []}
      />
    </main>
  );
}
