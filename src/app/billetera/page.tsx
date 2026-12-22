import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { WalletClient } from "@/components/wallet/wallet-client";
import { ActionButton } from "@/components/ui/action-button";

export default async function BilleteraPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-[var(--font-display)] text-3xl font-bold">Billetera Interna</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Inicia sesión para consultar tu saldo en USD y recargar con Binance Pay.
        </p>
        <Link href="/login">
          <ActionButton variant="tactile">Iniciar Sesión</ActionButton>
        </Link>
      </main>
    );
  }

  const [{ data: wallet }, { data: txs }, { data: bpConfig }] = await Promise.all([
    supabase.from("wallet_balances").select("balance_usd").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("wallet_transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("binance_pay_config").select("is_enabled, pay_id").eq("id", 1).maybeSingle(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <WalletClient
        initialBalanceUsd={Number(wallet?.balance_usd ?? 0)}
        transactions={txs ?? []}
        binanceEnabled={Boolean(bpConfig?.is_enabled)}
        binancePayId={bpConfig?.pay_id ?? "PENDIENTE_CONFIGURAR"}
      />
    </main>
  );
}
