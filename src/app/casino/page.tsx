import Link from "next/link";
import { Lock } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createPublicSupabaseClient } from "@/lib/supabase/admin";
import { getActivePaymentMethods, getStoreBootstrapData } from "@/lib/data/store-bootstrap";
import { CasinoClient } from "@/components/casino/casino-client";
import { ActionButton } from "@/components/ui/action-button";

export const metadata = {
  title: "Casino Soul",
};

export default async function CasinoSoulPage() {
  const pub = createPublicSupabaseClient();

  const [
    bootstrap,
    paymentMethods,
    { data: configs },
    { data: prizes },
    { data: rifas },
    { data: misiones },
  ] = await Promise.all([
    getStoreBootstrapData(),
    getActivePaymentMethods(),
    pub.from("config_economia").select("*"),
    pub
      .from("casino_premios")
      .select("*")
      .eq("juego", "ruleta")
      .eq("activo", true)
      .order("sort_order")
      .order("id"),
    pub.from("rifas").select("*").order("fecha_cierre", { ascending: true }).limit(20),
    pub.from("casino_misiones").select("*").eq("activa", true),
  ]);

  const cfgMap = new Map<string, number>();
  for (const c of configs ?? []) {
    cfgMap.set(c.clave, c.valor_entero ?? 0);
  }

  const casinoPublico = (cfgMap.get("casino_publico") ?? 0) === 1;
  const user = bootstrap.user;
  const isSuperAdmin = user?.baseRole === "SUPER_ADMIN";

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

  const activeRifaIds = (rifas ?? [])
    .filter((r) => r.estado === "activa")
    .map((r) => r.id);

  const [{ data: boletos }, rachaRow] = await Promise.all([
    activeRifaIds.length > 0
      ? pub.from("rifa_boletos").select("*").in("rifa_id", activeRifaIds)
      : Promise.resolve({ data: [] }),
    user
      ? (async () => {
          const supabase = await createServerSupabaseClient();
          const { data } = await supabase
            .from("user_profiles")
            .select("racha_dia")
            .eq("user_id", user.id)
            .maybeSingle();
          return data;
        })()
      : Promise.resolve(null),
  ]);

  const streakRewardsCents = [1, 2, 3, 4, 5, 6, 7].map(
    (d) => cfgMap.get(`racha_dia_${d}`) ?? d * 5
  );

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-10 sm:px-6">
      <CasinoClient
        userId={user?.id ?? null}
        userName={user?.displayName ?? "Cliente"}
        initialSb={user?.soulBitsCents ?? 0}
        initialBono={user?.soulBitsBonoCents ?? 0}
        initialCoinsUsd={user?.soulCoinsUsd ?? 0}
        initialRachaDia={rachaRow?.racha_dia ?? 0}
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
        paymentMethods={paymentMethods}
        currencies={bootstrap.currencies}
      />
    </main>
  );
}
