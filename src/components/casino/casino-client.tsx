"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Crown,
  Dices,
  Gift,
  Plus,
  Ticket,
  Trophy,
} from "lucide-react";
import { BuySoulBitsModal } from "@/components/casino/buy-soul-bits-modal";
import { RouletteWheel } from "@/components/casino/roulette-wheel";
import { ScratchAndBoxes } from "@/components/casino/scratch-and-boxes";
import { RafflesTab } from "@/components/casino/raffles-tab";
import {
  StreakMissionsRanking,
  type RankingEntry,
} from "@/components/casino/streak-missions-ranking";
import { centsToSb, formatSb } from "@/lib/casino/format";
import type { Database } from "@/lib/types/database.types";

type PrizeRow = Database["public"]["Tables"]["casino_premios"]["Row"];
type RifaRow = Database["public"]["Tables"]["rifas"]["Row"];
type BoletoRow = Database["public"]["Tables"]["rifa_boletos"]["Row"];
type MisionRow = Database["public"]["Tables"]["casino_misiones"]["Row"];
type PaymentMethodRow = Database["public"]["Tables"]["payment_methods"]["Row"];
type CurrencyRow = Database["public"]["Tables"]["currencies"]["Row"];

export function CasinoClient({
  userId,
  userName,
  initialSb,
  initialBono,
  initialCoinsUsd,
  initialRachaDia,
  isHiddenPreview,
  costs,
  streakRewardsCents,
  roulettePrizes,
  rifas,
  boletos,
  misiones,
  ranking,
  paymentMethods,
  currencies,
}: {
  userId: string | null;
  userName: string;
  initialSb: number;
  initialBono: number;
  initialCoinsUsd: number;
  initialRachaDia: number;
  isHiddenPreview: boolean;
  costs: {
    ruleta: number;
    raspadito: number;
    bronce: number;
    plata: number;
    oro: number;
  };
  streakRewardsCents: number[];
  roulettePrizes: PrizeRow[];
  rifas: RifaRow[];
  boletos: BoletoRow[];
  misiones: MisionRow[];
  ranking: RankingEntry[];
  paymentMethods: PaymentMethodRow[];
  currencies: CurrencyRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"ruleta" | "rifas" | "raspadito" | "racha">("ruleta");
  const [sb, setSb] = useState(initialSb);
  const [bono, setBono] = useState(initialBono);
  const [coinsUsd, setCoinsUsd] = useState(initialCoinsUsd);
  const [buyModalOpen, setBuyModalOpen] = useState(false);

  const totalSb = sb + bono;

  const handleBalanceUpdate = (nextSb: number, nextBono: number) => {
    setSb(nextSb);
    setBono(nextBono);
  };

  const modes = [
    {
      id: "ruleta" as const,
      title: "Ruleta VIP",
      subtitle: `Gira desde ${formatSb(costs.ruleta)} y gana al instante`,
      icon: Dices,
      accent: "from-red-600/30 via-transparent to-yellow-500/20",
    },
    {
      id: "rifas" as const,
      title: "Rifas en Vivo",
      subtitle: `${rifas.filter((r) => r.estado === "activa").length} sorteo(s) activos · Elige tu número`,
      icon: Ticket,
      accent: "from-yellow-500/20 via-transparent to-transparent",
    },
    {
      id: "raspadito" as const,
      title: "Raspadito & Cajas",
      subtitle: `Raspa desde ${formatSb(costs.raspadito)} o abre Bronce/Plata/Oro`,
      icon: Gift,
      accent: "from-red-600/20 via-transparent to-transparent",
    },
    {
      id: "racha" as const,
      title: "Racha Gratis & Premios",
      subtitle: "Reclama Soul Bits gratis cada 24h y sube el ranking",
      icon: CalendarDays,
      accent: "from-yellow-500/20 via-transparent to-red-600/10",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 selection:bg-yellow-400 selection:text-black">
      {isHiddenPreview && (
        <div className="rounded-xl border border-red-500/50 bg-red-600/15 px-4 py-2.5 font-mono text-xs text-white">
          MODO VISTA PREVIA SUPER_ADMIN — Casino Soul está actualmente OCULTO para el público.
        </div>
      )}

      {/* HERO + SALDO */}
      <section className="relative overflow-hidden rounded-2xl border border-red-600/40 bg-[#120E0D] p-6 shadow-[0_0_50px_-15px_rgba(225,29,72,0.35)] md:p-8">
        {/* Resplandores de fondo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-red-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-10 h-64 w-64 rounded-full bg-yellow-500/15 blur-3xl"
        />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Izquierda: Copy + Pasos */}
          <div className="space-y-5 lg:col-span-7">
            <div className="flex items-center gap-3">
              <h1 className="font-[var(--font-display)] text-[clamp(2.2rem,4.5vw,3.1rem)] font-bold tracking-tight text-white">
                Casino <span className="text-yellow-400">Soul</span>
              </h1>
              <Crown className="h-7 w-7 text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.6)]" />
            </div>

            <p className="max-w-xl text-sm leading-relaxed text-neutral-300 md:text-base">
              Participa con{" "}
              <span className="font-semibold text-yellow-400">Soul Bits</span> (1.00 SB = $1.00
              USD) en nuestra Ruleta VIP, Rifas con números únicos, Raspadito instantáneo y Cajas
              Misteriosas. Premios verificados en servidor al instante.
            </p>

            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
              {[
                { num: "01", text: "Recarga o reclama Soul Bits gratis cada 24h", icon: Gift },
                { num: "02", text: "Elige Ruleta, Rifas, Raspadito o Cajas", icon: Dices },
                { num: "03", text: "Gana premios en SB, boletos o recargas", icon: Trophy },
              ].map(({ num, text, icon: Icon }) => (
                <div
                  key={num}
                  className="flex items-start justify-between gap-2 rounded-xl border border-red-500/25 bg-black/50 p-3 backdrop-blur-sm"
                >
                  <div>
                    <span className="font-mono text-xs font-bold text-yellow-400">{num}</span>
                    <p className="mt-0.5 text-[11px] leading-snug text-neutral-300">{text}</p>
                  </div>
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-yellow-400/70" />
                </div>
              ))}
            </div>
          </div>

          {/* Derecha: Panel de Saldo */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-yellow-400/40 bg-gradient-to-br from-[#1B1211] to-[#0E0B0A] p-5 shadow-[0_0_30px_-10px_rgba(250,204,21,0.25)]">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-red-400">
                  Tu saldo de juego
                </span>
                <Trophy className="h-4 w-4 text-yellow-400" />
              </div>

              <div className="flex items-baseline gap-2">
                <span className="font-mono text-4xl font-bold tabular-nums text-yellow-400">
                  {centsToSb(totalSb).toFixed(2)}
                </span>
                <span className="font-mono text-xl font-bold text-yellow-300">SB</span>
              </div>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-neutral-400">
                Equivalente: ${centsToSb(totalSb).toFixed(2)} USD
              </p>

              <div className="my-4 h-px bg-white/10" />

              <div className="mb-5 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-neutral-400">Comprados</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-white">
                    {formatSb(sb)}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-400">Bono Gratis</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-red-400">
                    {formatSb(bono)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setBuyModalOpen(true)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 px-4 py-3 text-sm font-bold text-black shadow-[0_0_20px_-5px_rgba(250,204,21,0.7)] transition-[filter,transform] duration-150 hover:brightness-110 active:translate-y-[1px] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>Comprar Soul Bits</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* TARJETAS DE MODOS */}
      <nav aria-label="Salas de Casino Soul" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {modes.map((mode) => {
          const Icon = mode.icon;
          const isActive = tab === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setTab(mode.id)}
              className={`group relative cursor-pointer overflow-hidden rounded-xl border p-4 text-left transition-[transform,border-color,box-shadow,background-color] duration-200 hover:-translate-y-0.5 active:translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 ${
                isActive
                  ? "border-yellow-400 bg-[#1A1110] shadow-[0_0_24px_-6px_rgba(250,204,21,0.35)]"
                  : "border-white/10 bg-[#120E0D] hover:border-red-500/50"
              }`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-tr ${mode.accent} opacity-70`}
              />

              <div className="relative mb-3 flex items-center justify-between">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                    isActive
                      ? "border-red-400/50 bg-red-600/20 text-yellow-400"
                      : "border-white/10 bg-black/40 text-yellow-400/80"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                {isActive && (
                  <span className="rounded-md bg-yellow-400 px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-black">
                    Jugando
                  </span>
                )}
              </div>

              <h3 className="relative text-sm font-bold text-white">{mode.title}</h3>
              <p className="relative mt-1 text-xs leading-snug text-neutral-400">
                {mode.subtitle}
              </p>
            </button>
          );
        })}
      </nav>

      {/* SALA ACTIVA */}
      {tab === "ruleta" && (
        <RouletteWheel
          prizes={roulettePrizes}
          costCents={costs.ruleta}
          onBalanceUpdate={handleBalanceUpdate}
        />
      )}

      {tab === "rifas" && (
        <RafflesTab
          rifas={rifas}
          boletos={boletos}
          userId={userId}
          onBalanceUpdate={handleBalanceUpdate}
          onRefresh={() => router.refresh()}
        />
      )}

      {tab === "raspadito" && (
        <ScratchAndBoxes
          scratchCostCents={costs.raspadito}
          boxCosts={{ bronce: costs.bronce, plata: costs.plata, oro: costs.oro }}
          onBalanceUpdate={handleBalanceUpdate}
        />
      )}

      {tab === "racha" && (
        <StreakMissionsRanking
          rachaDia={initialRachaDia}
          streakRewardsCents={streakRewardsCents}
          misiones={misiones}
          ranking={ranking}
          soulCoinsUsd={coinsUsd}
          userId={userId}
          onBalanceUpdate={handleBalanceUpdate}
          onCoinsUpdate={setCoinsUsd}
        />
      )}

      <BuySoulBitsModal
        open={buyModalOpen}
        onClose={() => setBuyModalOpen(false)}
        userId={userId}
        userName={userName}
        paymentMethods={paymentMethods}
        currencies={currencies}
      />
    </div>
  );
}
