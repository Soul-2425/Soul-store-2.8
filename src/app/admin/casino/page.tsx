"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Trash2, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import {
  centsToSb,
  computeProbabilityStats,
  formatSb,
  sbToCents,
} from "@/lib/casino/format";
import type { Database } from "@/lib/types/database.types";

type ConfigRow = Database["public"]["Tables"]["config_economia"]["Row"];
type PrizeRow = Database["public"]["Tables"]["casino_premios"]["Row"];
type RifaRow = Database["public"]["Tables"]["rifas"]["Row"];
type MisionEnvioRow = Database["public"]["Tables"]["casino_misiones_envios"]["Row"];
type MisionRow = Database["public"]["Tables"]["casino_misiones"]["Row"];
type SbMovRow = Database["public"]["Tables"]["soul_bits_movimientos"]["Row"];

const GAMES = [
  { key: "ruleta", label: "Ruleta", costKey: "costo_giro_ruleta" },
  { key: "raspadito", label: "Raspadito", costKey: "costo_raspadito" },
  { key: "caja_bronce", label: "Caja Bronce", costKey: "costo_caja_bronce" },
  { key: "caja_plata", label: "Caja Plata", costKey: "costo_caja_plata" },
  { key: "caja_oro", label: "Caja Oro", costKey: "costo_caja_oro" },
] as const;

const INTEGER_ONLY_KEYS = new Set([
  "casino_publico",
  "doble_o_nada_max_intentos",
  "doble_o_nada_prob_ganar",
]);

export default function AdminCasinoPage() {
  const router = useRouter();
  const [section, setSection] = useState<"parametros" | "probabilidades" | "rifas" | "misiones">(
    "parametros"
  );
  const [configs, setConfigs] = useState<ConfigRow[]>([]);
  const [prizes, setPrizes] = useState<PrizeRow[]>([]);
  const [rifas, setRifas] = useState<RifaRow[]>([]);
  const [ticketCounts, setTicketCounts] = useState<Record<string, number>>({});
  const [envios, setEnvios] = useState<MisionEnvioRow[]>([]);
  const [misiones, setMisiones] = useState<MisionRow[]>([]);
  const [movs, setMovs] = useState<SbMovRow[]>([]);

  const [selectedGame, setSelectedGame] = useState<PrizeRow["juego"]>("ruleta");

  // Nuevo premio
  const [newPrizeName, setNewPrizeName] = useState("");
  const [newPrizeType, setNewPrizeType] = useState<PrizeRow["tipo"]>("sb");
  const [newPrizeValueSb, setNewPrizeValueSb] = useState("0.25");
  const [newPrizeWeight, setNewPrizeWeight] = useState("10");
  const [newPrizeColor, setNewPrizeColor] = useState("#e11d2e");
  const [newPrizeRifaRef, setNewPrizeRifaRef] = useState<"diaria" | "semanal" | "mensual">("diaria");

  // Nueva rifa (con fecha y hora en formato 24h garantizado)
  const [rifaSubTab, setRifaSubTab] = useState<"creadas" | "crear">("creadas");
  const [selectedRifaId, setSelectedRifaId] = useState<string | null>(null);
  const [rifaTipo, setRifaTipo] = useState<"diaria" | "semanal" | "mensual">("diaria");
  const [rifaTitulo, setRifaTitulo] = useState("");
  const [rifaPremio, setRifaPremio] = useState("");
  const [rifaCostoSb, setRifaCostoSb] = useState("0.25");
  const [rifaMin, setRifaMin] = useState("10");
  const [rifaMax, setRifaMax] = useState("100");
  const [rifaLimitUser, setRifaLimitUser] = useState("5");
  const [rifaFecha, setRifaFecha] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [rifaHora24, setRifaHora24] = useState("20");
  const [rifaMinuto, setRifaMinuto] = useState("00");

  const loadAll = async () => {
    const supabase = createClient();
    const [
      { data: cfg },
      { data: pr },
      { data: rf },
      { data: tk },
      { data: ev },
      { data: ms },
      { data: mv },
    ] = await Promise.all([
      supabase.from("config_economia").select("*").order("categoria").order("clave"),
      supabase.from("casino_premios").select("*").order("sort_order").order("id"),
      supabase.from("rifas").select("*").order("created_at", { ascending: false }),
      supabase.from("rifa_boletos").select("rifa_id"),
      supabase
        .from("casino_misiones_envios")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("casino_misiones").select("*"),
      supabase
        .from("soul_bits_movimientos")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
    ]);

    setConfigs(cfg ?? []);
    setPrizes(pr ?? []);
    setRifas(rf ?? []);
    setEnvios(ev ?? []);
    setMisiones(ms ?? []);
    setMovs(mv ?? []);

    const counts: Record<string, number> = {};
    for (const row of tk ?? []) {
      counts[row.rifa_id] = (counts[row.rifa_id] ?? 0) + 1;
    }
    setTicketCounts(counts);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const casinoPublico = useMemo(() => {
    const row = configs.find((c) => c.clave === "casino_publico");
    return (row?.valor_entero ?? 0) === 1;
  }, [configs]);

  const toggleCasinoPublico = async () => {
    const nextVal = casinoPublico ? 0 : 1;
    const supabase = createClient();
    const { error } = await supabase
      .from("config_economia")
      .update({ valor_entero: nextVal, updated_at: new Date().toISOString() })
      .eq("clave", "casino_publico");

    if (error) {
      toast.error(error.message);
      return;
    }
    setConfigs((prev) =>
      prev.map((c) => (c.clave === "casino_publico" ? { ...c, valor_entero: nextVal } : c))
    );
    toast.success(
      nextVal === 1
        ? "Casino Soul ACTIVADO y visible para el público"
        : "Casino Soul OCULTO del público (solo pruebas SUPER_ADMIN)"
    );
    await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});
    router.refresh();
  };

  const saveConfigValue = async (clave: string, rawInput: string) => {
    const isPlainInt = INTEGER_ONLY_KEYS.has(clave);
    const num = Number(rawInput);
    if (!Number.isFinite(num) || num < 0) {
      toast.error("Valor inválido");
      return;
    }
    const valorEntero = isPlainInt ? Math.round(num) : sbToCents(num);
    const supabase = createClient();
    const { error } = await supabase
      .from("config_economia")
      .update({ valor_entero: valorEntero, updated_at: new Date().toISOString() })
      .eq("clave", clave);

    if (error) {
      toast.error(error.message);
      return;
    }
    setConfigs((prev) =>
      prev.map((c) => (c.clave === clave ? { ...c, valor_entero: valorEntero } : c))
    );
    toast.success(`Parámetro "${clave}" guardado`);
  };

  const gamePrizes = useMemo(
    () => prizes.filter((p) => p.juego === selectedGame),
    [prizes, selectedGame]
  );

  const selectedGameCostCents = useMemo(() => {
    const meta = GAMES.find((g) => g.key === selectedGame);
    const row = configs.find((c) => c.clave === meta?.costKey);
    return row?.valor_entero ?? 25;
  }, [configs, selectedGame]);

  const probStats = useMemo(
    () => computeProbabilityStats(gamePrizes, selectedGameCostCents),
    [gamePrizes, selectedGameCostCents]
  );

  const historicalStats = useMemo(() => {
    let spent = 0;
    let paid = 0;
    for (const m of movs) {
      if (m.tipo.endsWith("_gasto") || m.tipo === "rifa_boleto") spent += Math.abs(m.monto_sb);
      if (m.tipo.endsWith("_premio")) paid += Math.max(0, m.monto_sb);
    }
    return { spent, paid, net: spent - paid };
  }, [movs]);

  const handleAddPrize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrizeName.trim()) return;
    const supabase = createClient();
    const { error } = await supabase.from("casino_premios").insert({
      juego: selectedGame,
      nombre: newPrizeName.trim(),
      color_hex: newPrizeColor,
      tipo: newPrizeType,
      valor_sb:
        newPrizeType === "sb" || newPrizeType === "sb_bono"
          ? sbToCents(Number(newPrizeValueSb) || 0)
          : 0,
      peso: Math.max(1, Math.round(Number(newPrizeWeight) || 1)),
      rifa_tipo_ref: newPrizeType === "boleto_rifa" ? newPrizeRifaRef : null,
      activo: true,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewPrizeName("");
    toast.success("Premio agregado");
    loadAll();
  };

  const handleUpdatePrize = async (prize: PrizeRow) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("casino_premios")
      .update({
        nombre: prize.nombre,
        valor_sb: prize.valor_sb,
        peso: Math.max(1, prize.peso),
        color_hex: prize.color_hex,
        activo: prize.activo,
      })
      .eq("id", prize.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Premio "${prize.nombre}" actualizado`);
    loadAll();
  };

  const handleDeletePrize = async (id: number) => {
    const supabase = createClient();
    const { error } = await supabase.from("casino_premios").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Premio eliminado");
    loadAll();
  };

  const handleCreateRifa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rifaTitulo.trim() || !rifaPremio.trim() || !rifaFecha) {
      toast.error("Completa título, premio y fecha de cierre.");
      return;
    }
    const hh = String(Math.min(23, Math.max(0, Number(rifaHora24) || 0))).padStart(2, "0");
    const mm = String(Math.min(59, Math.max(0, Number(rifaMinuto) || 0))).padStart(2, "0");
    const cierreDate = new Date(`${rifaFecha}T${hh}:${mm}:00`);
    if (Number.isNaN(cierreDate.getTime())) {
      toast.error("Fecha u hora inválida.");
      return;
    }
    const supabase = createClient();
    const { data: createdRifa, error } = await supabase
      .from("rifas")
      .insert({
        tipo: rifaTipo,
        titulo: rifaTitulo.trim(),
        premio_descripcion: rifaPremio.trim(),
        costo_boleto_sb: Math.max(1, sbToCents(Number(rifaCostoSb) || 0.25)),
        minimo_boletos: Math.max(1, Number(rifaMin) || 1),
        maximo_boletos: rifaMax.trim() ? Number(rifaMax) : null,
        limite_por_usuario: rifaLimitUser.trim() ? Number(rifaLimitUser) : null,
        fecha_cierre: cierreDate.toISOString(),
      })
      .select("id")
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setRifaTitulo("");
    setRifaPremio("");
    toast.success(`Rifa creada (cierra el ${rifaFecha} a las ${hh}:${mm})`);
    await loadAll();
    if (createdRifa?.id) setSelectedRifaId(createdRifa.id);
    setRifaSubTab("creadas");
  };

  const handleSortearRifa = async (rifaId: string) => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("sortear_rifa", { p_rifa_id: rifaId });
    if (error) {
      toast.error(error.message);
      return;
    }
    const res = data as { ganador_publico?: string; boleto_ganador?: number } | null;
    toast.success(`Ganador: ${res?.ganador_publico} (Boleto #${res?.boleto_ganador})`);
    loadAll();
  };

  const handleReembolsarRifa = async (rifaId: string) => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("reembolsar_rifa", { p_rifa_id: rifaId });
    if (error) {
      toast.error(error.message);
      return;
    }
    const res = data as { usuarios_reembolsados?: number } | null;
    toast.success(`Rifa cancelada · ${res?.usuarios_reembolsados ?? 0} usuario(s) reembolsados`);
    loadAll();
  };

  const handleReviewMission = async (envio: MisionEnvioRow, approve: boolean) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("casino_misiones_envios")
      .update({ estado: approve ? "aprobada" : "rechazada" })
      .eq("id", envio.id);
    if (error) {
      toast.error(error.message);
      return;
    }

    if (approve) {
      const mision = misiones.find((m) => m.id === envio.mision_id);
      if (mision && mision.recompensa_sb > 0) {
        await supabase.rpc("admin_ajustar_moneda_virtual", {
          p_target_user_id: envio.user_id,
          p_moneda: "soul_bits",
          p_subtipo: "bono",
          p_monto_decimal: centsToSb(mision.recompensa_sb),
          p_motivo: `Misión aprobada: ${mision.titulo}`,
        });
      }
    }

    toast.success(approve ? "Misión aprobada y SB Bono acreditados" : "Misión rechazada");
    loadAll();
  };

  return (
    <div className="space-y-6">
      {/* Encabezado + Suiche Público Principal */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
            Casino — Administración
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Controla visibilidad pública, costos en Soul Bits (1.00 SB = $1.00 USD), probabilidades, estadísticas y rifas.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleCasinoPublico}
          className={`flex cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border px-4 py-2.5 font-mono text-xs font-bold uppercase transition-transform duration-150 ease-[var(--ease-press)] active:translate-y-[1px] ${
            casinoPublico
              ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
              : "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-[var(--ink-primary)]"
          }`}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              casinoPublico ? "bg-emerald-400" : "bg-[var(--accent-primary)]"
            }`}
          />
          <span>{casinoPublico ? "Casino Público: ACTIVADO" : "Casino Público: OCULTO"}</span>
        </button>
      </div>

      {/* Resumen histórico rápido */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
          <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
            Total Jugado (Últ. 500 mov.)
          </span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--accent-yellow)]">
            {formatSb(historicalStats.spent)}
          </p>
        </div>
        <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
          <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
            Total Pagado en Premios
          </span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--accent-pink)]">
            {formatSb(historicalStats.paid)}
          </p>
        </div>
        <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
          <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
            Margen Neto Casa
          </span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
            {formatSb(historicalStats.net)}
          </p>
        </div>
      </div>

      {/* Pestañas internas */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "parametros", label: "Parámetros y Costos" },
          { key: "probabilidades", label: "Probabilidades y Estadísticas" },
          { key: "rifas", label: "Rifas" },
          { key: "misiones", label: "Misiones" },
        ].map((tab) => (
          <ActionButton
            key={tab.key}
            variant={section === tab.key ? "tactile" : "hairline"}
            className="text-xs"
            onClick={() => setSection(tab.key as typeof section)}
          >
            {tab.label}
          </ActionButton>
        ))}
      </div>

      {/* 1. Parámetros y Costos */}
      {section === "parametros" && (
        <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
          <h2 className="font-[var(--font-display)] text-xl font-bold">
            Costos y Recompensas Dinámicas (config_economia)
          </h2>
          <div className="space-y-2.5">
            {configs
              .filter((c) => c.clave !== "casino_publico")
              .map((cfg) => {
                const isInt = INTEGER_ONLY_KEYS.has(cfg.clave);
                const displayVal = isInt
                  ? String(cfg.valor_entero ?? 0)
                  : centsToSb(cfg.valor_entero).toFixed(2);

                return (
                  <div
                    key={cfg.clave}
                    className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 text-xs"
                  >
                    <div className="max-w-lg">
                      <p className="font-mono font-bold text-[var(--accent-yellow)]">{cfg.clave}</p>
                      <p className="text-[var(--ink-muted)]">{cfg.descripcion}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id={`cfg-${cfg.clave}`}
                        type="number"
                        step={isInt ? "1" : "0.01"}
                        defaultValue={displayVal}
                        className="w-28 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                      <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                        {cfg.clave.includes("prob") ? "%" : isInt ? "uds" : "SB"}
                      </span>
                      <ActionButton
                        variant="hairline"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => {
                          const el = document.getElementById(
                            `cfg-${cfg.clave}`
                          ) as HTMLInputElement | null;
                          if (el) saveConfigValue(cfg.clave, el.value);
                        }}
                      >
                        Guardar
                      </ActionButton>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* 2. Probabilidades y Estadísticas */}
      {section === "probabilidades" && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {GAMES.map((g) => (
              <ActionButton
                key={g.key}
                variant={selectedGame === g.key ? "highlight" : "hairline"}
                className="text-xs"
                onClick={() => setSelectedGame(g.key)}
              >
                {g.label}
              </ActionButton>
            ))}
          </div>

          {/* Métricas de Probabilidad / RTP en vivo */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
              <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Costo Jugada
              </span>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                {formatSb(selectedGameCostCents)}
              </p>
            </div>
            <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
              <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Valor Esperado (EV)
              </span>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--accent-yellow)]">
                {formatSb(probStats.expectedValueCents)}
              </p>
            </div>
            <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
              <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                RTP Jugador (%)
              </span>
              <p
                className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                  probStats.rtpPercent > 95 ? "text-[var(--accent-primary)]" : "text-emerald-400"
                }`}
              >
                {probStats.rtpPercent}%
              </p>
            </div>
            <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
              <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Margen Casa (%)
              </span>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--accent-pink)]">
                {probStats.houseEdgePercent}%
              </p>
            </div>
          </div>

          {/* Tabla editable de premios y pesos */}
          <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
            <h2 className="font-[var(--font-display)] text-xl font-bold">
              Premios y Probabilidad Real ({selectedGame})
            </h2>
            <div className="space-y-2">
              <div className="hidden grid-cols-[auto_1.3fr_0.7fr_0.7fr_0.7fr_auto] gap-2 px-3 font-mono text-[10px] uppercase text-[var(--ink-muted)] sm:grid">
                <span className="w-8">Color</span>
                <span>Nombre del Premio</span>
                <span>Valor (SB)</span>
                <span>Peso</span>
                <span>Probabilidad</span>
                <span>Acciones</span>
              </div>
              {gamePrizes.map((prize) => {
                const probPct =
                  prize.activo && probStats.totalWeight > 0
                    ? ((prize.peso / probStats.totalWeight) * 100).toFixed(2)
                    : "0.00";
                return (
                  <div
                    key={prize.id}
                    className="grid items-center gap-2 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 text-xs sm:grid-cols-[auto_1.3fr_0.7fr_0.7fr_0.7fr_auto]"
                  >
                    <input
                      type="color"
                      value={prize.color_hex}
                      onChange={(e) =>
                        setPrizes((prev) =>
                          prev.map((x) =>
                            x.id === prize.id ? { ...x, color_hex: e.target.value } : x
                          )
                        )
                      }
                      className="h-8 w-8 cursor-pointer border border-[var(--border-hairline)] bg-transparent"
                    />
                    <input
                      value={prize.nombre}
                      onChange={(e) =>
                        setPrizes((prev) =>
                          prev.map((x) =>
                            x.id === prize.id ? { ...x, nombre: e.target.value } : x
                          )
                        )
                      }
                      className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={centsToSb(prize.valor_sb)}
                      onChange={(e) =>
                        setPrizes((prev) =>
                          prev.map((x) =>
                            x.id === prize.id
                              ? { ...x, valor_sb: sbToCents(Number(e.target.value) || 0) }
                              : x
                          )
                        )
                      }
                      title="Valor en SB"
                      className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5 font-mono tabular-nums"
                    />
                    <input
                      type="number"
                      min="1"
                      value={prize.peso}
                      onChange={(e) =>
                        setPrizes((prev) =>
                          prev.map((x) =>
                            x.id === prize.id
                              ? { ...x, peso: Math.max(1, Number(e.target.value) || 1) }
                              : x
                          )
                        )
                      }
                      title="Peso relativo"
                      className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5 font-mono tabular-nums"
                    />
                    <span className="font-mono font-bold tabular-nums text-[var(--accent-yellow)]">
                      {probPct}%
                    </span>
                    <div className="flex items-center gap-1.5">
                      <ActionButton
                        variant="hairline"
                        className="px-2.5 py-1 text-[11px]"
                        onClick={() => handleUpdatePrize(prize)}
                      >
                        Guardar
                      </ActionButton>
                      <button
                        type="button"
                        onClick={() => handleDeletePrize(prize.id)}
                        className="cursor-pointer p-1.5 text-[var(--ink-muted)] hover:text-[var(--accent-primary)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Agregar nuevo premio */}
            <form
              onSubmit={handleAddPrize}
              className="mt-4 grid gap-2 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-6"
            >
              <input
                required
                value={newPrizeName}
                onChange={(e) => setNewPrizeName(e.target.value)}
                placeholder="Nuevo premio (ej. 2.00 SB)"
                className="sm:col-span-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
              />
              <select
                value={newPrizeType}
                onChange={(e) => setNewPrizeType(e.target.value as PrizeRow["tipo"])}
                className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2 py-2 text-xs"
              >
                <option value="sb">SB Comprado</option>
                <option value="sb_bono">SB Bono</option>
                <option value="boleto_rifa">Boleto Rifa</option>
                <option value="cupon">Cupón</option>
                <option value="producto">Producto</option>
                <option value="nada">Sin premio</option>
              </select>
              {newPrizeType === "boleto_rifa" ? (
                <select
                  value={newPrizeRifaRef}
                  onChange={(e) =>
                    setNewPrizeRifaRef(e.target.value as "diaria" | "semanal" | "mensual")
                  }
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2 py-2 text-xs"
                >
                  <option value="diaria">Rifa Diaria</option>
                  <option value="semanal">Rifa Semanal</option>
                  <option value="mensual">Rifa Mensual</option>
                </select>
              ) : (
                <input
                  type="number"
                  step="0.01"
                  value={newPrizeValueSb}
                  onChange={(e) => setNewPrizeValueSb(e.target.value)}
                  placeholder="Valor SB"
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-2 font-mono text-xs"
                />
              )}
              <input
                type="number"
                min="1"
                value={newPrizeWeight}
                onChange={(e) => setNewPrizeWeight(e.target.value)}
                placeholder="Peso"
                className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-2 font-mono text-xs"
              />
              <ActionButton type="submit" variant="tactile" className="text-xs">
                <Plus className="h-3.5 w-3.5" />
                <span>Agregar</span>
              </ActionButton>
            </form>
          </div>
        </div>
      )}

      {/* 3. Rifas (Sub-pestañas: Rifas Creadas vs Crear Nueva Rifa) */}
      {section === "rifas" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex gap-2">
              <ActionButton
                variant={rifaSubTab === "creadas" ? "highlight" : "hairline"}
                className="text-xs"
                onClick={() => setRifaSubTab("creadas")}
              >
                Rifas Creadas ({rifas.length})
              </ActionButton>
              <ActionButton
                variant={rifaSubTab === "crear" ? "tactile" : "hairline"}
                className="text-xs"
                onClick={() => setRifaSubTab("crear")}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Crear Nueva Rifa</span>
              </ActionButton>
            </div>
          </div>

          {rifaSubTab === "crear" && (
          <form
            onSubmit={handleCreateRifa}
            className="grid gap-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:grid-cols-3"
          >
            <h2 className="font-[var(--font-display)] text-xl font-bold sm:col-span-3">
              Crear Nueva Rifa
            </h2>

            <label className="space-y-1 text-xs">
              <span className="block font-mono uppercase text-[var(--ink-muted)]">
                Tipo de Rifa *
              </span>
              <select
                value={rifaTipo}
                onChange={(e) => setRifaTipo(e.target.value as "diaria" | "semanal" | "mensual")}
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
              >
                <option value="diaria">Diaria (24h)</option>
                <option value="semanal">Semanal (7 días)</option>
                <option value="mensual">Mensual</option>
              </select>
              <span className="block text-[10px] text-[var(--ink-muted)]">
                Define el color y categoría del sorteo.
              </span>
            </label>

            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="block font-mono uppercase text-[var(--ink-muted)]">
                Título de la Rifa *
              </span>
              <input
                required
                value={rifaTitulo}
                onChange={(e) => setRifaTitulo(e.target.value)}
                placeholder="Ej. Rifa Diaria Free Fire"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
              />
              <span className="block text-[10px] text-[var(--ink-muted)]">
                Nombre público visible en la tarjeta (ej. &quot;Rifa Diaria Free Fire&quot;).
              </span>
            </label>

            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="block font-mono uppercase text-[var(--ink-muted)]">
                Premio a Entregar *
              </span>
              <input
                required
                value={rifaPremio}
                onChange={(e) => setRifaPremio(e.target.value)}
                placeholder="Ej. 100+10 Diamantes Free Fire o 5.00 SB"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
              />
              <span className="block text-[10px] text-[var(--ink-muted)]">
                Describe el premio exacto que recibe el ganador.
              </span>
            </label>

            <label className="space-y-1 text-xs">
              <span className="block font-mono uppercase text-[var(--accent-yellow)]">
                Costo por Boleto (SB) *
              </span>
              <input
                required
                type="number"
                step="0.01"
                value={rifaCostoSb}
                onChange={(e) => setRifaCostoSb(e.target.value)}
                placeholder="0.25"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs tabular-nums"
              />
              <span className="block text-[10px] text-[var(--ink-muted)]">
                Ej. 0.25 = $0.25 USD · 1.00 = $1.00 USD.
              </span>
            </label>

            <label className="space-y-1 text-xs">
              <span className="block font-mono uppercase text-[var(--ink-muted)]">
                Mínimo de Boletos *
              </span>
              <input
                type="number"
                min="1"
                value={rifaMin}
                onChange={(e) => setRifaMin(e.target.value)}
                placeholder="10"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs tabular-nums"
              />
              <span className="block text-[10px] text-[var(--ink-muted)]">
                Mínimo vendido para poder sortear (si no llega, puedes reembolsar).
              </span>
            </label>

            <label className="space-y-1 text-xs">
              <span className="block font-mono uppercase text-[var(--ink-muted)]">
                Máximo de Boletos (vacío = ilimitado)
              </span>
              <input
                type="number"
                min="1"
                value={rifaMax}
                onChange={(e) => setRifaMax(e.target.value)}
                placeholder="100"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs tabular-nums"
              />
              <span className="block text-[10px] text-[var(--ink-muted)]">
                Ej. 50 o 100 números totales disponibles (1 al 100).
              </span>
            </label>

            <label className="space-y-1 text-xs">
              <span className="block font-mono uppercase text-[var(--ink-muted)]">
                Límite por Usuario
              </span>
              <input
                type="number"
                min="1"
                value={rifaLimitUser}
                onChange={(e) => setRifaLimitUser(e.target.value)}
                placeholder="5"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs tabular-nums"
              />
              <span className="block text-[10px] text-[var(--ink-muted)]">
                Ej. 5 boletos máx. por persona (vacío = sin límite).
              </span>
            </label>

            <div className="space-y-1 text-xs sm:col-span-2">
              <span className="block font-mono uppercase text-[var(--ink-muted)]">
                Fecha y Hora de Cierre (Formato 24 horas) *
              </span>
              <div className="grid grid-cols-[1.4fr_0.8fr_0.8fr] gap-2">
                <input
                  required
                  type="date"
                  value={rifaFecha}
                  onChange={(e) => setRifaFecha(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
                />
                <select
                  aria-label="Hora en formato 24 horas"
                  value={rifaHora24}
                  onChange={(e) => setRifaHora24(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-2 font-mono text-xs tabular-nums"
                >
                  {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0")).map((h) => (
                    <option key={h} value={h} className="bg-[#141418] text-[#fafafa]">
                      {h} h
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Minutos"
                  value={rifaMinuto}
                  onChange={(e) => setRifaMinuto(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-2 font-mono text-xs tabular-nums"
                >
                  {Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0")).map((m) => (
                    <option key={m} value={m} className="bg-[#141418] text-[#fafafa]">
                      :{m}
                    </option>
                  ))}
                </select>
              </div>
              <span className="block text-[10px] text-[var(--ink-muted)]">
                Ej. 20 h :00 = 8:00 PM · 00 h :00 = medianoche · 14 h :30 = 2:30 PM.
              </span>
            </div>

            <div className="flex items-end pb-4">
              <ActionButton type="submit" variant="tactile" className="w-full text-xs">
                Crear Rifa
              </ActionButton>
            </div>
          </form>
          )}

          {rifaSubTab === "creadas" && (
            <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
              {/* Lista clickable: Rifa 1, Rifa 2... */}
              <div className="space-y-2 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
                <h2 className="font-[var(--font-display)] text-lg font-bold">Rifas Creadas</h2>
                {rifas.length > 0 ? (
                  rifas.map((r, idx) => {
                    const num = rifas.length - idx;
                    const active = selectedRifaId === r.id;
                    const sold = ticketCounts[r.id] ?? 0;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedRifaId(r.id)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 border p-3 text-left text-xs ${
                          active
                            ? "border-[var(--accent-yellow)] bg-[var(--surface-base)]"
                            : "border-[var(--border-hairline)] bg-transparent hover:border-[var(--accent-yellow)]"
                        }`}
                      >
                        <div>
                          <p className="font-mono text-[11px] font-bold text-[var(--accent-yellow)]">
                            Rifa {num} · <span className="uppercase text-[var(--accent-pink)]">{r.tipo}</span>
                          </p>
                          <p className="mt-0.5 font-semibold text-[var(--ink-primary)]">{r.titulo}</p>
                        </div>
                        <div className="text-right font-mono text-[10px]">
                          <span className="block uppercase text-[var(--ink-muted)]">{r.estado}</span>
                          <span className="tabular-nums text-[var(--ink-primary)]">
                            {sold} bol.
                          </span>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <p className="font-mono text-xs text-[var(--ink-muted)]">
                    Aún no has creado rifas. Pulsa &quot;Crear Nueva Rifa&quot;.
                  </p>
                )}
              </div>

              {/* Panel de Detalles al hacer clic */}
              <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
                {(() => {
                  const sel = rifas.find((r) => r.id === selectedRifaId) ?? rifas[0];
                  if (!sel) {
                    return (
                      <p className="font-mono text-xs text-[var(--ink-muted)]">
                        Selecciona una rifa de la lista para ver todos sus datos.
                      </p>
                    );
                  }
                  const sold = ticketCounts[sel.id] ?? 0;
                  const recaudado = sold * sel.costo_boleto_sb;
                  const cierre24 = new Date(sel.fecha_cierre).toLocaleString("es-VE", {
                    hour12: false,
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                        <div>
                          <span className="font-mono text-[11px] uppercase text-[var(--accent-pink)]">
                            Rifa {sel.tipo} · {sel.estado}
                          </span>
                          <h3 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {sel.titulo}
                          </h3>
                        </div>
                        <span className="border border-[var(--accent-yellow)] bg-[var(--surface-base)] px-3 py-1 font-mono text-xs font-bold tabular-nums text-[var(--accent-yellow)]">
                          {formatSb(sel.costo_boleto_sb)} / boleto
                        </span>
                      </div>

                      <dl className="grid gap-3 text-xs sm:grid-cols-2">
                        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 sm:col-span-2">
                          <dt className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                            Premio a Entregar
                          </dt>
                          <dd className="mt-1 text-sm font-bold text-[var(--ink-primary)]">
                            {sel.premio_descripcion}
                          </dd>
                        </div>
                        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
                          <dt className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                            Boletos Vendidos
                          </dt>
                          <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--accent-yellow)]">
                            {sold} / Mín {sel.minimo_boletos}
                            {sel.maximo_boletos ? ` / Máx ${sel.maximo_boletos}` : " (Ilimitado)"}
                          </dd>
                        </div>
                        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
                          <dt className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                            Total Recaudado
                          </dt>
                          <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-emerald-400">
                            {formatSb(recaudado)}
                          </dd>
                        </div>
                        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
                          <dt className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                            Límite por Usuario
                          </dt>
                          <dd className="mt-1 font-mono tabular-nums text-[var(--ink-primary)]">
                            {sel.limite_por_usuario ?? "Sin límite"}
                          </dd>
                        </div>
                        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
                          <dt className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                            Fecha y Hora de Cierre (24h)
                          </dt>
                          <dd className="mt-1 font-mono tabular-nums text-[var(--ink-primary)]">
                            {cierre24}
                          </dd>
                        </div>
                      </dl>

                      {sel.ganador_nombre_publico && (
                        <div className="border border-emerald-400 bg-emerald-500/10 p-3 font-mono text-xs text-emerald-300">
                          Ganador: <strong>{sel.ganador_nombre_publico}</strong> · Boleto #
                          {sel.boleto_ganador}
                        </div>
                      )}

                      {sel.estado === "activa" && (
                        <div className="flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-3">
                          <ActionButton
                            variant="highlight"
                            className="px-3 py-1.5 text-xs"
                            onClick={() => handleSortearRifa(sel.id)}
                          >
                            <Trophy className="h-3.5 w-3.5" />
                            <span>Sortear Rifa</span>
                          </ActionButton>
                          <ActionButton
                            variant="hairline"
                            className="px-3 py-1.5 text-xs"
                            onClick={() => handleReembolsarRifa(sel.id)}
                          >
                            Cancelar y Reembolsar SB
                          </ActionButton>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Misiones */}
      {section === "misiones" && (
        <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
          <h2 className="font-[var(--font-display)] text-xl font-bold">
            Validación de Misiones Rápidas
          </h2>
          {envios.length > 0 ? (
            envios.map((ev) => {
              const m = misiones.find((x) => x.id === ev.mision_id);
              return (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {m?.titulo ?? "Misión"} ·{" "}
                      <span className="font-mono uppercase text-[var(--accent-yellow)]">
                        {ev.estado}
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                      Evidencia: {ev.evidencia_texto || ev.evidencia_media_key || "Sin texto"}
                    </p>
                  </div>
                  {ev.estado === "pendiente" && (
                    <div className="flex gap-2">
                      <ActionButton
                        variant="highlight"
                        className="px-2.5 py-1 text-xs"
                        onClick={() => handleReviewMission(ev, true)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Aprobar</span>
                      </ActionButton>
                      <ActionButton
                        variant="hairline"
                        className="px-2.5 py-1 text-xs"
                        onClick={() => handleReviewMission(ev, false)}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Rechazar</span>
                      </ActionButton>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <p className="font-mono text-xs text-[var(--ink-muted)]">
              No hay envíos de misiones pendientes.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
