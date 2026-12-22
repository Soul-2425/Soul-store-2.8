"use client";

import { useMemo, useState } from "react";
import { Ticket, Trophy } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { formatSb } from "@/lib/casino/format";
import type { Database } from "@/lib/types/database.types";

type RifaRow = Database["public"]["Tables"]["rifas"]["Row"];
type BoletoRow = Database["public"]["Tables"]["rifa_boletos"]["Row"];

export function RafflesTab({
  rifas,
  boletos,
  userId,
  onBalanceUpdate,
  onRefresh,
}: {
  rifas: RifaRow[];
  boletos: BoletoRow[];
  userId: string | null;
  onBalanceUpdate: (sb: number, bono: number) => void;
  onRefresh: () => void;
}) {
  const [selectedNumbers, setSelectedNumbers] = useState<Record<string, string>>({});
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const activeRifas = useMemo(() => rifas.filter((r) => r.estado === "activa"), [rifas]);
  const pastWinners = useMemo(
    () => rifas.filter((r) => r.estado === "sorteada" && r.ganador_nombre_publico).slice(0, 10),
    [rifas]
  );

  const handleBuyTicket = async (rifa: RifaRow, ticketNum: number) => {
    if (!Number.isInteger(ticketNum) || ticketNum < 1) {
      toast.error("Ingresa un número de boleto válido.");
      return;
    }
    setBuyingId(rifa.id);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("comprar_boleto_rifa", {
        p_rifa_id: rifa.id,
        p_numero_boleto: ticketNum,
      });
      if (error) throw error;
      const res = data as { nuevo_saldo_sb: number; nuevo_saldo_bono: number };
      onBalanceUpdate(res.nuevo_saldo_sb, res.nuevo_saldo_bono);
      toast.success(`¡Boleto #${ticketNum} comprado para ${rifa.titulo}!`);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo comprar el boleto");
    } finally {
      setBuyingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {activeRifas.length > 0 ? (
        <div className="grid gap-5 lg:grid-cols-3">
          {activeRifas.map((rifa) => {
            const rifaTickets = boletos.filter((b) => b.rifa_id === rifa.id);
            const takenSet = new Set(rifaTickets.map((b) => b.numero_boleto));
            const myTickets = userId
              ? rifaTickets.filter((b) => b.user_id === userId).map((b) => b.numero_boleto)
              : [];
            const maxGrid = Math.min(rifa.maximo_boletos ?? 50, 50);
            const pct = rifa.maximo_boletos
              ? Math.min(100, Math.round((rifaTickets.length / rifa.maximo_boletos) * 100))
              : Math.min(100, Math.round((rifaTickets.length / rifa.minimo_boletos) * 100));

            const tierAccent =
              rifa.tipo === "mensual"
                ? "border-[var(--accent-yellow)] shadow-[0_0_25px_rgba(250,204,21,0.16)]"
                : rifa.tipo === "semanal"
                  ? "border-[var(--accent-pink)] shadow-[0_0_25px_rgba(255,59,141,0.16)]"
                  : "border-[var(--accent-primary)] shadow-[0_0_25px_rgba(225,29,46,0.16)]";

            const badgeColor =
              rifa.tipo === "mensual"
                ? "bg-[var(--accent-yellow)] text-[var(--accent-yellow-ink)]"
                : rifa.tipo === "semanal"
                  ? "bg-[var(--accent-pink)] text-[var(--ink-primary)]"
                  : "bg-[var(--accent-primary)] text-[var(--ink-primary)]";

            return (
              <article
                key={rifa.id}
                className={`flex flex-col justify-between gap-4 border-2 ${tierAccent} bg-[var(--surface-elevated)] p-5`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase">
                    <span className={`px-2.5 py-0.5 font-bold ${badgeColor}`}>
                      Rifa {rifa.tipo}
                    </span>
                    <span className="font-bold tabular-nums text-[var(--accent-yellow)]">
                      Boleto: {formatSb(rifa.costo_boleto_sb)}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                      {rifa.titulo}
                    </h3>
                    <div className="mt-2 border border-[var(--accent-yellow)]/50 bg-[var(--surface-base)] px-3 py-2">
                      <span className="block font-mono text-[10px] uppercase text-[var(--accent-yellow)]">
                        Premio en Juego
                      </span>
                      <p className="text-sm font-bold text-[var(--ink-primary)]">
                        {rifa.premio_descripcion}
                      </p>
                    </div>
                  </div>

                  {/* Barra de progreso */}
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                      <span>
                        Vendidos: {rifaTickets.length}
                        {rifa.maximo_boletos ? ` / ${rifa.maximo_boletos}` : ` (mín ${rifa.minimo_boletos})`}
                      </span>
                      <span>Cierra: {new Date(rifa.fecha_cierre).toLocaleDateString("es-VE")}</span>
                    </div>
                    <div className="h-2 w-full bg-[var(--surface-base)]">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[var(--accent-yellow)]"
                      />
                    </div>
                  </div>

                  {myTickets.length > 0 && (
                    <p className="font-mono text-[11px] text-[var(--accent-pink)]">
                      Tus boletos: {myTickets.map((n) => `#${n}`).join(", ")}
                    </p>
                  )}

                  {/* Selector rápido de números */}
                  <div className="grid grid-cols-10 gap-1 pt-1">
                    {Array.from({ length: maxGrid }, (_, i) => i + 1).map((num) => {
                      const taken = takenSet.has(num);
                      const picked = Number(selectedNumbers[rifa.id]) === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          disabled={taken}
                          onClick={() =>
                            setSelectedNumbers((prev) => ({ ...prev, [rifa.id]: String(num) }))
                          }
                          className={`h-7 font-mono text-[10px] tabular-nums ${
                            taken
                              ? "cursor-not-allowed bg-[var(--surface-base)] text-[var(--ink-muted)]/35 line-through"
                              : picked
                                ? "cursor-pointer border border-[var(--accent-yellow)] bg-[var(--accent-yellow)] font-bold text-[var(--accent-yellow-ink)]"
                                : "cursor-pointer border border-[var(--border-hairline)] bg-[var(--surface-base)] text-[var(--ink-primary)] hover:border-[var(--accent-yellow)]"
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <input
                    type="number"
                    min="1"
                    max={rifa.maximo_boletos ?? undefined}
                    value={selectedNumbers[rifa.id] ?? ""}
                    onChange={(e) =>
                      setSelectedNumbers((prev) => ({ ...prev, [rifa.id]: e.target.value }))
                    }
                    placeholder="# Boleto"
                    className="w-24 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                  />
                  <ActionButton
                    variant="tactile"
                    className="flex-1 text-xs"
                    disabled={buyingId === rifa.id}
                    onClick={() => handleBuyTicket(rifa, Number(selectedNumbers[rifa.id]))}
                  >
                    <Ticket className="h-3.5 w-3.5" />
                    <span>{buyingId === rifa.id ? "Comprando..." : "Comprar Boleto"}</span>
                  </ActionButton>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-10 text-center font-mono text-xs text-[var(--ink-muted)]">
          No hay rifas activas en este momento. ¡Vuelve pronto!
        </div>
      )}

      {/* Últimos Ganadores Públicos */}
      <section className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[var(--accent-yellow)]" />
          <h2 className="font-[var(--font-display)] text-xl font-bold">Últimos Ganadores</h2>
        </div>
        {pastWinners.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pastWinners.map((w) => (
              <div
                key={w.id}
                className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 text-xs"
              >
                <span className="font-mono text-[10px] uppercase text-[var(--accent-pink)]">
                  Rifa {w.tipo}
                </span>
                <p className="font-semibold text-[var(--ink-primary)]">{w.titulo}</p>
                <p className="mt-1 font-mono text-[var(--accent-yellow)]">
                  {w.ganador_nombre_publico} · Boleto #{w.boleto_ganador}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="font-mono text-xs text-[var(--ink-muted)]">
            Los ganadores de cada sorteo aparecerán aquí con su nombre protegido por privacidad.
          </p>
        )}
      </section>
    </div>
  );
}
