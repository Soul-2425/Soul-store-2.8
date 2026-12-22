"use client";

import { useState } from "react";
import { ArrowRightLeft, CalendarCheck, Crown, Gift, Send } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { formatSb } from "@/lib/casino/format";
import type { Database } from "@/lib/types/database.types";

type MisionRow = Database["public"]["Tables"]["casino_misiones"]["Row"];

export interface RankingEntry {
  displayName: string;
  totalSpentCents: number;
}

export function StreakMissionsRanking({
  rachaDia,
  streakRewardsCents,
  misiones,
  ranking,
  soulCoinsUsd,
  userId,
  onBalanceUpdate,
  onCoinsUpdate,
}: {
  rachaDia: number;
  streakRewardsCents: number[];
  misiones: MisionRow[];
  ranking: RankingEntry[];
  soulCoinsUsd: number;
  userId: string | null;
  onBalanceUpdate: (sb: number, bono: number) => void;
  onCoinsUpdate: (sc: number) => void;
}) {
  const [currentStreak, setCurrentStreak] = useState(rachaDia);
  const [claiming, setClaiming] = useState(false);
  const [convertAmount, setConvertAmount] = useState("1.00");
  const [converting, setConverting] = useState(false);
  const [evidences, setEvidences] = useState<Record<string, string>>({});

  const handleCheckin = async () => {
    setClaiming(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("reclamar_checkin_diario");
      if (error) throw error;
      const res = data as {
        dia: number;
        recompensa_sb: number;
        boleto_regalo: number | null;
        nuevo_saldo_sb: number;
        nuevo_saldo_bono: number;
      };
      setCurrentStreak(res.dia);
      onBalanceUpdate(res.nuevo_saldo_sb, res.nuevo_saldo_bono);
      toast.success(
        `¡Racha Día ${res.dia} reclamada! +${formatSb(res.recompensa_sb)} Bono${
          res.boleto_regalo ? ` + Boleto #${res.boleto_regalo}` : ""
        }`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo reclamar la racha");
    } finally {
      setClaiming(false);
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(convertAmount);
    if (!Number.isFinite(num) || num < 0.01) {
      toast.error("Monto mínimo: 0.01 SC");
      return;
    }
    setConverting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("convertir_coins_a_bits", {
        p_amount_usd: num,
      });
      if (error) throw error;
      const res = data as {
        nuevo_soul_coins: number;
        nuevo_saldo_sb: number;
        nuevo_saldo_bono: number;
      };
      onCoinsUpdate(Number(res.nuevo_soul_coins));
      onBalanceUpdate(res.nuevo_saldo_sb, res.nuevo_saldo_bono);
      toast.success(`Convertiste ${num.toFixed(2)} SC → ${num.toFixed(2)} SB`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo convertir");
    } finally {
      setConverting(false);
    }
  };

  const handleSubmitMission = async (misionId: string) => {
    if (!userId) {
      toast.error("Inicia sesión para enviar misiones.");
      return;
    }
    const text = (evidences[misionId] ?? "").trim();
    if (!text) {
      toast.error("Ingresa el enlace o detalle de tu prueba.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from("casino_misiones_envios").insert({
      mision_id: misionId,
      user_id: userId,
      evidencia_texto: text,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setEvidences((prev) => ({ ...prev, [misionId]: "" }));
    toast.success("Evidencia enviada — un administrador la validará pronto.");
  };

  return (
    <div className="space-y-8">
      {/* Racha Diaria 7 días */}
      <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-[var(--accent-yellow)]" />
            <h2 className="font-[var(--font-display)] text-2xl font-bold">
              Racha Diaria (Gratis cada 24h)
            </h2>
          </div>
          <ActionButton variant="highlight" disabled={claiming} onClick={handleCheckin}>
            {claiming ? "Reclamando..." : "Reclamar Recompensa de Hoy"}
          </ActionButton>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {streakRewardsCents.map((reward, idx) => {
            const day = idx + 1;
            const claimed = day <= currentStreak;
            return (
              <div
                key={day}
                className={`border p-3 text-center ${
                  claimed
                    ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/10"
                    : "border-[var(--border-hairline)] bg-[var(--surface-base)]"
                }`}
              >
                <span className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                  Día {day}
                </span>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--accent-yellow)]">
                  +{formatSb(reward)}
                </p>
                {day === 7 && (
                  <span className="mt-1 block font-mono text-[9px] uppercase text-[var(--accent-pink)]">
                    + Boleto Rifa
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Conversión Soul Coins -> Soul Bits */}
        <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-[var(--accent-pink)]" />
            <h2 className="font-[var(--font-display)] text-xl font-bold">
              Recargar Soul Bits desde Soul Coins
            </h2>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Saldo disponible en Soul Coins:{" "}
            <strong className="font-mono text-[var(--ink-primary)]">
              {soulCoinsUsd.toFixed(2)} SC
            </strong>
            . Conversión 1:1 (1.00 SC = 1.00 SB). Los Soul Bits son exclusivos de Casino Soul y no
            son retirables.
          </p>
          <form onSubmit={handleConvert} className="flex gap-2">
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={convertAmount}
              onChange={(e) => setConvertAmount(e.target.value)}
              className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm tabular-nums"
            />
            <ActionButton type="submit" variant="tactile" disabled={converting}>
              {converting ? "Convirtiendo..." : "Convertir a SB"}
            </ActionButton>
          </form>
        </section>

        {/* Ranking Semanal */}
        <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-[var(--accent-yellow)]" />
            <h2 className="font-[var(--font-display)] text-xl font-bold">
              Ranking / Torneo Semanal
            </h2>
          </div>
          {ranking.length > 0 ? (
            <div className="space-y-2">
              {ranking.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
                >
                  <span className="font-mono">
                    <strong className="text-[var(--accent-yellow)]">#{i + 1}</strong>{" "}
                    {r.displayName}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[var(--accent-pink)]">
                    {formatSb(r.totalSpentCents)} jugados
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-mono text-xs text-[var(--ink-muted)]">
              Aún no hay jugadas registradas esta semana. ¡Sé el primero en liderar el ranking!
            </p>
          )}
        </section>
      </div>

      {/* Misiones Rápidas */}
      <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-[var(--accent-pink)]" />
          <h2 className="font-[var(--font-display)] text-2xl font-bold">Misiones Rápidas</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {misiones.map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-[var(--ink-primary)]">{m.titulo}</h3>
                  <span className="font-mono text-xs font-bold text-[var(--accent-yellow)]">
                    +{formatSb(m.recompensa_sb)} Bono
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">{m.descripcion}</p>
              </div>

              <div className="flex gap-2">
                <input
                  value={evidences[m.id] ?? ""}
                  onChange={(e) =>
                    setEvidences((prev) => ({ ...prev, [m.id]: e.target.value }))
                  }
                  placeholder="Enlace o comentario de prueba"
                  className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs"
                />
                <ActionButton
                  variant="hairline"
                  className="px-3 py-1.5 text-xs"
                  onClick={() => handleSubmitMission(m.id)}
                >
                  <Send className="h-3.5 w-3.5" />
                </ActionButton>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
