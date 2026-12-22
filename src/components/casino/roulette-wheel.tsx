"use client";

import { useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Coins, Crown, Flame, RotateCw, Trophy } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { formatSb } from "@/lib/casino/format";
import type { Database } from "@/lib/types/database.types";

type PrizeRow = Database["public"]["Tables"]["casino_premios"]["Row"];

function getSliceColors(
  prize: PrizeRow,
  index: number,
): {
  color: string;
  text: string;
  tier: "neutral" | "common" | "red" | "gold" | "hot" | "jackpot";
} {
  const isJackpot =
    prize.nombre.toUpperCase().includes("JACKPOT") || prize.valor_sb >= 200;
  if (isJackpot) {
    return { color: "#FACC15", text: "#0B0908", tier: "jackpot" };
  }
  if (prize.tipo === "nada") {
    return { color: "#1A1615", text: "#E5E7EB", tier: "neutral" };
  }
  if (prize.tipo === "sb_bono") {
    return { color: "#2B2120", text: "#F3F4F6", tier: "common" };
  }
  if (prize.tipo === "boleto_rifa") {
    return { color: "#E11D48", text: "#FFFFFF", tier: "red" };
  }
  if (prize.valor_sb >= 100) {
    return { color: "#DC2626", text: "#FFFFFF", tier: "hot" };
  }
  if (prize.valor_sb >= 50) {
    return { color: "#D97706", text: "#FFFFFF", tier: "gold" };
  }
  const fallback = [
    { color: "#B91C1C", text: "#FFFFFF", tier: "red" as const },
    { color: "#D97706", text: "#FFFFFF", tier: "gold" as const },
    { color: "#E11D48", text: "#FFFFFF", tier: "red" as const },
  ];
  return fallback[index % fallback.length];
}

// Chispas y partículas doradas posicionadas alrededor del aro (más notorias cerca del sector dorado)
const GOLD_SPARKS = [
  { top: "6%", left: "22%", size: 5, delay: "0s", dur: "3.1s" },
  { top: "11%", left: "14%", size: 3, delay: "0.8s", dur: "2.7s" },
  { top: "18%", left: "7%", size: 6, delay: "0.3s", dur: "3.6s" },
  { top: "30%", left: "3%", size: 4, delay: "1.4s", dur: "2.9s" },
  { top: "52%", left: "4%", size: 3, delay: "0.6s", dur: "3.3s" },
  { top: "76%", left: "10%", size: 4, delay: "1.8s", dur: "3.5s" },
  { top: "8%", right: "24%", size: 4, delay: "1.1s", dur: "3.2s" },
  { top: "16%", right: "10%", size: 5, delay: "0.4s", dur: "2.8s" },
  { top: "38%", right: "4%", size: 3, delay: "1.6s", dur: "3.4s" },
  { top: "64%", right: "6%", size: 5, delay: "0.9s", dur: "3.0s" },
  { top: "82%", right: "14%", size: 4, delay: "1.3s", dur: "3.7s" },
  { top: "4%", left: "36%", size: 6, delay: "0.2s", dur: "2.6s" },
];

function playTickSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(720, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.045);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function RouletteWheel({
  prizes,
  costCents,
  onBalanceUpdate,
}: {
  prizes: PrizeRow[];
  costCents: number;
  onBalanceUpdate: (sb: number, bono: number) => void;
}) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [lastResult, setLastResult] = useState<{
    nombre: string;
    tipo: string;
    valor_sb: number;
    boleto?: number | null;
  } | null>(null);
  const [doubleSession, setDoubleSession] = useState<{
    id: string;
    montoCents: number;
  } | null>(null);
  const [flipping, setFlipping] = useState(false);
  const tickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activePrizes = useMemo(() => prizes.filter((p) => p.activo), [prizes]);
  const sliceAngle = activePrizes.length > 0 ? 360 / activePrizes.length : 360;

  const styledPrizes = useMemo(
    () =>
      activePrizes.map((p, i) => ({
        ...p,
        visual: getSliceColors(p, i),
      })),
    [activePrizes],
  );

  const wheelGradient = useMemo(() => {
    if (styledPrizes.length === 0) return "conic-gradient(#1A1615 0% 100%)";
    const stops = styledPrizes.map((p, i) => {
      const start = (i * 100) / styledPrizes.length;
      const end = ((i + 1) * 100) / styledPrizes.length;
      return `${p.visual.color} ${start}% ${end}%`;
    });
    return `conic-gradient(${stops.join(", ")})`;
  }, [styledPrizes]);

  const handleSpin = async () => {
    if (spinning || styledPrizes.length === 0) return;
    setSpinning(true);
    setDoubleSession(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("girar_ruleta");
      if (error) throw new Error(error.message);

      const res = data as {
        premio_index: number;
        premio: { id: number; nombre: string; tipo: string; valor_sb: number; color_hex: string };
        nuevo_saldo_sb: number;
        nuevo_saldo_bono: number;
        boleto_asignado?: number | null;
        doble_o_nada_session_id?: string | null;
      };

      const targetCenter = res.premio_index * sliceAngle + sliceAngle / 2;
      const targetAngle = (360 - targetCenter) % 360;
      const currentMod = ((rotation % 360) + 360) % 360;
      const delta = (targetAngle - currentMod + 360) % 360;
      const nextRotation = rotation + 360 * 5 + delta;

      setRotation(nextRotation);

      let ticks = 0;
      tickTimerRef.current = setInterval(() => {
        playTickSound();
        ticks++;
        if (ticks >= 24 && tickTimerRef.current) {
          clearInterval(tickTimerRef.current);
        }
      }, 150);

      setTimeout(() => {
        if (tickTimerRef.current) clearInterval(tickTimerRef.current);
        setSpinning(false);
        onBalanceUpdate(res.nuevo_saldo_sb, res.nuevo_saldo_bono);
        setLastResult({
          nombre: res.premio.nombre,
          tipo: res.premio.tipo,
          valor_sb: res.premio.valor_sb,
          boleto: res.boleto_asignado,
        });

        if (res.doble_o_nada_session_id && res.premio.valor_sb > 0) {
          setDoubleSession({
            id: res.doble_o_nada_session_id,
            montoCents: res.premio.valor_sb,
          });
        }

        if (res.premio.tipo !== "nada") {
          confetti({
            particleCount: res.premio.valor_sb >= 100 ? 110 : 50,
            spread: 75,
            origin: { y: 0.6 },
            colors: ["#E11D48", "#FACC15", "#FFFFFF"],
          });
          toast.success(`¡Ganaste: ${res.premio.nombre}!`);
        } else {
          toast("Sigue intentando en el próximo giro.");
        }
      }, 4100);
    } catch (err) {
      setSpinning(false);
      toast.error(err instanceof Error ? err.message : "No se pudo girar la ruleta");
    }
  };

  const handleDoubleOrNothing = async (choice: "cara" | "cruz") => {
    if (!doubleSession || flipping) return;
    setFlipping(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("jugar_doble_o_nada", {
        p_sesion_id: doubleSession.id,
        p_eleccion: choice,
      });
      if (error) throw new Error(error.message);

      const res = data as {
        gano: boolean;
        resultado_moneda: string;
        nuevo_monto_en_juego: number;
        puede_seguir: boolean;
        nuevo_saldo_sb: number;
        nuevo_saldo_bono: number;
      };

      onBalanceUpdate(res.nuevo_saldo_sb, res.nuevo_saldo_bono);
      if (res.gano) {
        confetti({
          particleCount: 80,
          spread: 70,
          colors: ["#FACC15", "#E11D48", "#FFFFFF"],
        });
        toast.success(
          `¡Salió ${res.resultado_moneda.toUpperCase()}! Duplicaste a ${formatSb(res.nuevo_monto_en_juego)}`,
        );
        if (res.puede_seguir) {
          setDoubleSession({ id: doubleSession.id, montoCents: res.nuevo_monto_en_juego });
        } else {
          setDoubleSession(null);
        }
      } else {
        toast.error(`Salió ${res.resultado_moneda.toUpperCase()} — Perdiste el premio arriesgado.`);
        setDoubleSession(null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error en Doble o Nada");
    } finally {
      setFlipping(false);
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* Ruleta Soul VIP */}
      <div className="relative flex flex-col items-center overflow-hidden rounded-2xl border border-red-600/45 bg-[#120E0D] p-6 shadow-[0_0_55px_-18px_rgba(225,29,72,0.45),inset_0_1px_0_rgba(250,204,21,0.2)] md:p-8 lg:col-span-7">
        {/* Resplandor radial cálido detrás de la ruleta */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_54%,rgba(250,204,21,0.14)_0%,rgba(225,29,72,0.2)_34%,transparent_68%)]"
        />

        {/* Encabezado serif + subtítulo en una línea */}
        <div className="relative z-10 mb-7 text-center">
          <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-white md:text-[28px]">
            Ruleta <span className="text-yellow-400">Soul VIP</span>
          </h2>
          <p className="mt-1 text-xs text-neutral-300/80">
            Pulsa el botón para girar — el premio se acredita al instante en tu saldo.
          </p>
        </div>

        {/* Escenario central con chispas doradas + aro marquesina */}
        <div className="relative mb-8 flex items-center justify-center p-4">
          {/* Chispas y partículas doradas flotando alrededor del aro */}
          <div aria-hidden="true" className="pointer-events-none absolute -inset-4 z-10">
            {GOLD_SPARKS.map((spark, idx) => (
              <span
                key={idx}
                style={{
                  top: spark.top,
                  left: spark.left,
                  right: spark.right,
                  width: `${spark.size}px`,
                  height: `${spark.size}px`,
                  animationDelay: spark.delay,
                  animationDuration: spark.dur,
                }}
                className="animate-casino-spark absolute rounded-full bg-yellow-300 shadow-[0_0_10px_2px_rgba(250,204,21,0.85)]"
              />
            ))}
          </div>

          {/* Puntero superior triangular dorado con destello */}
          <div
            aria-hidden="true"
            className="absolute -top-0.5 z-30 flex flex-col items-center"
          >
            <div className="h-3 w-3 -mb-1.5 rounded-full bg-yellow-200 blur-[3px]" />
            <div className="h-0 w-0 border-x-[13px] border-t-[24px] border-x-transparent border-t-yellow-400 drop-shadow-[0_0_12px_rgba(250,204,21,0.95)]" />
          </div>

          {/* Aro exterior metálico rojo y dorado con 24 bombillas de marquesina */}
          <div className="relative flex h-[312px] w-[312px] items-center justify-center rounded-full border-[3px] border-yellow-400/90 bg-[conic-gradient(from_0deg,#7F1D1D,#D97706,#991B1B,#FACC15,#7F1D1D,#B91C1C,#F59E0B,#7F1D1D)] p-4 shadow-[0_0_48px_-6px_rgba(225,29,72,0.7),0_0_32px_-8px_rgba(250,204,21,0.5),inset_0_2px_6px_rgba(255,255,255,0.35)] [--bulb-r:146px] md:h-[348px] md:w-[348px] md:[--bulb-r:164px]">
            {/* 24 Bombillas perimetrales encendidas */}
            {Array.from({ length: 24 }, (_, i) => {
              const deg = i * 15;
              const isWarm = i % 2 === 0;
              return (
                <span
                  key={i}
                  aria-hidden="true"
                  style={{
                    transform: `rotate(${deg}deg) translateY(calc(var(--bulb-r) * -1))`,
                  }}
                  className="pointer-events-none absolute flex items-center justify-center"
                >
                  <span
                    style={{ animationDelay: `${(i % 4) * 0.45}s` }}
                    className={`animate-marquee-glow block h-2.5 w-2.5 rounded-full ${
                      isWarm
                        ? "bg-[#FFFBEB] shadow-[0_0_10px_2px_rgba(250,204,21,0.95)]"
                        : "bg-yellow-400 shadow-[0_0_8px_1px_rgba(245,158,11,0.85)]"
                    }`}
                  />
                </span>
              );
            })}

            {/* Disco giratorio con gajos, líneas divisorias finas y relieve especular */}
            <div
              className="relative h-full w-full overflow-hidden rounded-full border-[3px] border-yellow-300/80 shadow-[inset_0_0_24px_rgba(0,0,0,0.65)]"
              style={{
                background: wheelGradient,
                transform: `rotate(${rotation}deg)`,
                transition: spinning
                  ? "transform 4000ms cubic-bezier(0.17, 0.67, 0.12, 0.99)"
                  : "none",
              }}
            >
              {/* Líneas divisorias finas entre gajos */}
              {styledPrizes.map((prize, idx) => {
                const dividerAngle = sliceAngle * idx;
                return (
                  <span
                    key={`div-${prize.id}`}
                    aria-hidden="true"
                    style={{ transform: `rotate(${dividerAngle}deg)` }}
                    className="pointer-events-none absolute left-1/2 top-0 h-1/2 w-[1.5px] -translate-x-1/2 origin-bottom bg-gradient-to-b from-yellow-200/75 via-yellow-400/50 to-black/60"
                  />
                );
              })}

              {/* Acabado de brillo/relieve sutil sobre los gajos */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_32%_24%,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.04)_42%,rgba(0,0,0,0.32)_100%)]"
              />

              {/* Etiquetas radiales en cada gajo */}
              {styledPrizes.map((prize, idx) => {
                const angle = sliceAngle * idx + sliceAngle / 2;
                return (
                  <div
                    key={prize.id}
                    className="pointer-events-none absolute inset-0 flex justify-center pt-5 md:pt-6"
                    style={{ transform: `rotate(${angle}deg)` }}
                  >
                    <span
                      className="max-w-[78px] text-center font-mono text-[10px] font-extrabold uppercase leading-tight tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] md:text-[11px]"
                      style={{ color: prize.visual.text }}
                    >
                      {prize.nombre}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Centro circular con bisel dorado y medalla roja con letra S */}
            <div className="absolute inset-0 z-20 m-auto flex h-16 w-16 items-center justify-center rounded-full border-[4px] border-yellow-300 bg-gradient-to-br from-red-500 via-red-700 to-red-950 shadow-[0_0_24px_rgba(250,204,21,0.75),inset_0_2px_5px_rgba(255,255,255,0.45)] ring-2 ring-yellow-500/50">
              <span className="font-[var(--font-display)] text-2xl font-black text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
                S
              </span>
            </div>
          </div>
        </div>

        {/* Botón inferior en píldora dorada con bisel interior */}
        <button
          type="button"
          onClick={handleSpin}
          disabled={spinning}
          className="relative z-10 flex cursor-pointer items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 px-9 py-3.5 text-sm font-extrabold text-[#0B0908] shadow-[0_6px_26px_-4px_rgba(250,204,21,0.7),inset_0_2px_1px_rgba(255,255,255,0.65),inset_0_-2px_4px_rgba(146,64,14,0.45)] ring-1 ring-inset ring-yellow-100/70 transition-[filter,transform,opacity] duration-150 hover:brightness-110 active:translate-y-[1px] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RotateCw className={`h-4 w-4 stroke-[2.5] ${spinning ? "animate-spin" : ""}`} />
          <span className="tabular-nums">
            {spinning ? "Girando..." : `Girar ahora · ${formatSb(costCents)}`}
          </span>
        </button>
      </div>

      {/* Tabla de Premios + Resultado / Doble o Nada */}
      <div className="space-y-4 lg:col-span-5">
        {lastResult && (
          <div className="rounded-2xl border border-yellow-400/50 bg-[#120E0D] p-5 shadow-[0_0_24px_-8px_rgba(250,204,21,0.35)]">
            <span className="font-mono text-[11px] uppercase tracking-wider text-yellow-400">
              Último Resultado
            </span>
            <p className="mt-1 font-[var(--font-display)] text-2xl font-bold text-white">
              {lastResult.nombre}
            </p>
            {lastResult.boleto && (
              <p className="mt-1 font-mono text-xs text-red-400">
                Boleto asignado automáticamente: #{lastResult.boleto}
              </p>
            )}
          </div>
        )}

        {doubleSession && (
          <div className="space-y-3 rounded-2xl border border-red-500/70 bg-[#120E0D] p-5 shadow-[0_0_24px_-8px_rgba(225,29,72,0.4)]">
            <div className="flex items-center gap-2 text-red-400">
              <Flame className="h-5 w-5" />
              <h3 className="font-[var(--font-display)] text-xl font-bold text-white">
                ¡Doble o Nada! ({formatSb(doubleSession.montoCents)})
              </h3>
            </div>
            <p className="text-xs text-neutral-400">
              Elige Cara o Cruz para duplicar tu premio a{" "}
              <strong className="text-yellow-400">
                {formatSb(doubleSession.montoCents * 2)}
              </strong>{" "}
              o perder el monto arriesgado.
            </p>
            <div className="flex flex-wrap gap-2">
              <ActionButton
                variant="highlight"
                disabled={flipping}
                onClick={() => handleDoubleOrNothing("cara")}
              >
                <Coins className="h-4 w-4" />
                <span>Cara</span>
              </ActionButton>
              <ActionButton
                variant="urban"
                disabled={flipping}
                onClick={() => handleDoubleOrNothing("cruz")}
              >
                <Coins className="h-4 w-4" />
                <span>Cruz</span>
              </ActionButton>
              <ActionButton
                variant="hairline"
                disabled={flipping}
                onClick={() => setDoubleSession(null)}
              >
                Quedarme con el premio
              </ActionButton>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-red-500/30 bg-[#120E0D] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-[var(--font-display)] text-lg font-bold text-white">
              Premios en la Ruleta
            </h3>
            <Trophy className="h-4 w-4 text-yellow-400" />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {styledPrizes.map((prize) => {
              const isJackpot = prize.visual.tier === "jackpot";
              const isHot = prize.visual.tier === "hot";
              return (
                <div
                  key={prize.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                    isJackpot
                      ? "border-yellow-400 bg-gradient-to-r from-yellow-500/20 via-amber-500/15 to-red-600/15 text-yellow-300 shadow-[0_0_15px_-5px_rgba(250,204,21,0.4)] sm:col-span-2 lg:col-span-1 xl:col-span-2"
                      : isHot
                        ? "border-red-500/60 bg-red-600/15 text-white"
                        : "border-white/10 bg-black/50 text-neutral-200"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: prize.visual.color }}
                    />
                    <span className="truncate">{prize.nombre}</span>
                  </div>
                  {isJackpot && <Crown className="h-4 w-4 shrink-0 text-yellow-400" />}
                  {isHot && <Flame className="h-3.5 w-3.5 shrink-0 text-red-400" />}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
