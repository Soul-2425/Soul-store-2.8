"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, Eye, Search, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { centsToSb, formatSb } from "@/lib/casino/format";
import type { Database } from "@/lib/types/database.types";

type ProfileRow = Database["public"]["Tables"]["user_profiles"]["Row"];
type WalletRow = Database["public"]["Tables"]["wallet_balances"]["Row"];
type WalletTxRow = Database["public"]["Tables"]["wallet_transactions"]["Row"];
type SbMovRow = Database["public"]["Tables"]["soul_bits_movimientos"]["Row"];
type RechargeRow = Database["public"]["Tables"]["virtual_currency_recharges"]["Row"];

export default function AdminMonedasVirtualesPage() {
  const [activeTab, setActiveTab] = useState<"soul_coins" | "soul_bits">("soul_coins");
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTxRow[]>([]);
  const [sbMovs, setSbMovs] = useState<SbMovRow[]>([]);
  const [recharges, setRecharges] = useState<RechargeRow[]>([]);
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Modal de ajuste manual
  const [adjustUser, setAdjustUser] = useState<ProfileRow | null>(null);
  const [adjustSubtipo, setAdjustSubtipo] = useState<"comprado" | "bono">("comprado");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    const supabase = createClient();
    const [{ data: p }, { data: w }, { data: wt }, { data: sm }, { data: rc }] = await Promise.all([
      supabase.from("user_profiles").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("wallet_balances").select("*").limit(200),
      supabase
        .from("wallet_transactions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(150),
      supabase
        .from("soul_bits_movimientos")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(150),
      supabase
        .from("virtual_currency_recharges")
        .select("*")
        .eq("status", "PENDING")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    setProfiles(p ?? []);
    setWallets(w ?? []);
    setWalletTxs(wt ?? []);
    setSbMovs(sm ?? []);
    setRecharges(rc ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const walletMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of wallets) map.set(w.user_id, Number(w.balance_usd ?? 0));
    return map;
  }, [wallets]);

  const profileNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of profiles) map.set(p.user_id, p.display_name);
    return map;
  }, [profiles]);

  const totalSoulCoins = useMemo(
    () => wallets.reduce((acc, w) => acc + Number(w.balance_usd ?? 0), 0),
    [wallets]
  );

  const totalSbComprados = useMemo(
    () => profiles.reduce((acc, p) => acc + (p.soul_bits ?? 0), 0),
    [profiles]
  );

  const totalSbBono = useMemo(
    () => profiles.reduce((acc, p) => acc + (p.soul_bits_bono ?? 0), 0),
    [profiles]
  );

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.display_name.toLowerCase().includes(q) ||
        (p.nickname ?? "").toLowerCase().includes(q) ||
        (p.whatsapp ?? "").toLowerCase().includes(q) ||
        p.user_id.toLowerCase().includes(q)
    );
  }, [profiles, search]);

  const filteredWalletTxs = useMemo(
    () =>
      selectedUserId
        ? walletTxs.filter((tx) => tx.user_id === selectedUserId)
        : walletTxs,
    [walletTxs, selectedUserId]
  );

  const filteredSbMovs = useMemo(
    () =>
      selectedUserId
        ? sbMovs.filter((m) => m.user_id === selectedUserId)
        : sbMovs,
    [sbMovs, selectedUserId]
  );

  const pendingRechargesForTab = useMemo(
    () => recharges.filter((r) => r.target_currency === activeTab),
    [recharges, activeTab]
  );

  const handleApproveRecharge = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase.rpc("aprobar_recarga_moneda_virtual", {
      p_recharge_id: id,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Recarga aprobada y acreditada al cliente");
    loadAll();
  };

  const handleRejectRecharge = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("virtual_currency_recharges")
      .update({ status: "REJECTED" })
      .eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.info("Solicitud rechazada");
    loadAll();
  };

  const openReceipt = async (path: string) => {
    const supabase = createClient();
    const { data, error } = await supabase.storage.from("receipts").createSignedUrl(path, 300);
    if (error || !data?.signedUrl) {
      toast.error("No se pudo abrir el comprobante");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustUser) return;
    const num = Number(adjustAmount);
    if (!Number.isFinite(num) || num === 0) {
      toast.error("Ingresa un monto válido diferente de cero (ej. 5.00 o -1.50).");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("admin_ajustar_moneda_virtual", {
        p_target_user_id: adjustUser.user_id,
        p_moneda: activeTab,
        p_subtipo: adjustSubtipo,
        p_monto_decimal: num,
        p_motivo: adjustReason.trim() || "Ajuste manual desde Monedas Virtual",
      });

      if (error) throw error;
      toast.success(
        `Ajuste aplicado a ${adjustUser.display_name} (${num > 0 ? "+" : ""}${num.toFixed(2)} ${
          activeTab === "soul_coins" ? "SC" : "SB"
        })`
      );
      setAdjustUser(null);
      setAdjustAmount("");
      setAdjustReason("");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo aplicar el ajuste");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
            Monedas Virtual
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Administra por separado <strong>Soul Coins</strong> (tienda/revendedores) y{" "}
            <strong>Soul Bits</strong> (exclusivo Casino Soul · 1.00 SB = $1.00 USD) con trazabilidad por cliente.
          </p>
        </div>

        {/* Selector de Moneda */}
        <div className="flex gap-2">
          <ActionButton
            variant={activeTab === "soul_coins" ? "tactile" : "hairline"}
            className="text-xs"
            onClick={() => {
              setActiveTab("soul_coins");
              setSelectedUserId(null);
            }}
          >
            Soul Coins (Tienda)
          </ActionButton>
          <ActionButton
            variant={activeTab === "soul_bits" ? "highlight" : "hairline"}
            className="text-xs"
            onClick={() => {
              setActiveTab("soul_bits");
              setSelectedUserId(null);
            }}
          >
            Soul Bits (Casino)
          </ActionButton>
        </div>
      </div>

      {/* KPIs por Moneda */}
      {activeTab === "soul_coins" ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Total Soul Coins Circulantes
            </span>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--accent-yellow)]">
              {totalSoulCoins.toFixed(2)} SC
            </p>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              Equivalente: ${totalSoulCoins.toFixed(2)} USD
            </span>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Cuentas con Saldo SC
            </span>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--ink-primary)]">
              {wallets.filter((w) => Number(w.balance_usd) > 0).length}
            </p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Movimientos Registrados
            </span>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--accent-pink)]">
              {walletTxs.length}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Soul Bits Comprados
            </span>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--accent-yellow)]">
              {formatSb(totalSbComprados)}
            </p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Soul Bits Bono (Racha/Misiones)
            </span>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--accent-pink)]">
              {formatSb(totalSbBono)}
            </p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Total Circulante en Casino
            </span>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--ink-primary)]">
              {formatSb(totalSbComprados + totalSbBono)}
            </p>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              = ${centsToSb(totalSbComprados + totalSbBono).toFixed(2)} USD
            </span>
          </div>
        </div>
      )}

      {/* Solicitudes de Recarga Directa Pendientes */}
      {pendingRechargesForTab.length > 0 && (
        <section className="space-y-3 border-2 border-[var(--accent-yellow)] bg-[var(--surface-elevated)] p-5">
          <h2 className="font-[var(--font-display)] text-xl font-bold text-[var(--accent-yellow)]">
            Solicitudes de Compra Pendientes ({pendingRechargesForTab.length})
          </h2>
          <div className="space-y-2.5">
            {pendingRechargesForTab.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[var(--ink-primary)]">
                    {rec.user_name} solicita{" "}
                    <strong className="font-mono text-[var(--accent-yellow)]">
                      {Number(rec.amount_usd).toFixed(2)}{" "}
                      {rec.target_currency === "soul_bits" ? "SB" : "SC"}
                    </strong>
                  </p>
                  <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                    Pagó: {Number(rec.paid_local_amount).toFixed(2)} {rec.paid_currency_code} ·{" "}
                    {rec.payment_method}
                    {rec.payment_reference ? ` · Ref: ${rec.payment_reference}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionButton
                    variant="hairline"
                    className="px-2.5 py-1 text-[11px]"
                    onClick={() => openReceipt(rec.payment_receipt_key)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Comprobante</span>
                  </ActionButton>
                  <ActionButton
                    variant="highlight"
                    className="px-2.5 py-1 text-[11px]"
                    onClick={() => handleApproveRecharge(rec.id)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Aprobar y Acreditar</span>
                  </ActionButton>
                  <ActionButton
                    variant="hairline"
                    className="px-2.5 py-1 text-[11px]"
                    onClick={() => handleRejectRecharge(rec.id)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </ActionButton>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Buscador de Clientes + Saldos */}
      <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
            {activeTab === "soul_coins"
              ? "Clientes — Saldo de Soul Coins"
              : "Clientes — Saldo de Soul Bits"}
          </h2>
          <label className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-1.5 text-xs">
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, nickname o WhatsApp"
              className="w-60 bg-transparent text-xs text-[var(--ink-primary)] focus:outline-none"
            />
          </label>
        </div>

        {loading ? (
          <p className="font-mono text-xs text-[var(--ink-muted)]">Cargando clientes...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] font-mono uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="py-2.5 pr-3">Cliente</th>
                  <th className="py-2.5 pr-3">Rol / Grado</th>
                  {activeTab === "soul_coins" ? (
                    <th className="py-2.5 pr-3">Saldo Soul Coins</th>
                  ) : (
                    <>
                      <th className="py-2.5 pr-3">SB Comprados</th>
                      <th className="py-2.5 pr-3">SB Bono</th>
                      <th className="py-2.5 pr-3">Total SB</th>
                    </>
                  )}
                  <th className="py-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filteredProfiles.map((p) => {
                  const sc = walletMap.get(p.user_id) ?? 0;
                  const isSelected = selectedUserId === p.user_id;
                  return (
                    <tr
                      key={p.user_id}
                      className={isSelected ? "bg-[var(--surface-base)]" : "hover:bg-[var(--surface-base)]/50"}
                    >
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[var(--ink-primary)]">{p.display_name}</p>
                        <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                          {p.whatsapp || p.nickname || p.user_id.slice(0, 8)}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-[var(--ink-muted)]">
                        {p.base_role} · {p.tier_grade}
                      </td>
                      {activeTab === "soul_coins" ? (
                        <td className="py-2.5 pr-3 font-mono font-bold tabular-nums text-[var(--accent-yellow)]">
                          {sc.toFixed(2)} SC
                        </td>
                      ) : (
                        <>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-[var(--ink-primary)]">
                            {formatSb(p.soul_bits)}
                          </td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-[var(--accent-pink)]">
                            {formatSb(p.soul_bits_bono)}
                          </td>
                          <td className="py-2.5 pr-3 font-mono font-bold tabular-nums text-[var(--accent-yellow)]">
                            {formatSb(p.soul_bits + p.soul_bits_bono)}
                          </td>
                        </>
                      )}
                      <td className="py-2.5 text-right">
                        <div className="inline-flex gap-2">
                          <ActionButton
                            variant={isSelected ? "highlight" : "hairline"}
                            className="px-2.5 py-1 text-[11px]"
                            onClick={() =>
                              setSelectedUserId(isSelected ? null : p.user_id)
                            }
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>{isSelected ? "Viendo" : "Seguimiento"}</span>
                          </ActionButton>
                          <ActionButton
                            variant="tactile"
                            className="px-2.5 py-1 text-[11px]"
                            onClick={() => {
                              setAdjustUser(p);
                              setAdjustSubtipo("comprado");
                              setAdjustAmount("");
                              setAdjustReason("");
                            }}
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                            <span>Ajustar</span>
                          </ActionButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Seguimiento y Auditoría de Movimientos */}
      <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
          <div>
            <h2 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
              Seguimiento de Movimientos —{" "}
              {selectedUserId
                ? profileNameMap.get(selectedUserId) ?? "Cliente"
                : "Todos los clientes"}
            </h2>
            <p className="font-mono text-[11px] text-[var(--ink-muted)]">
              {activeTab === "soul_coins"
                ? "Depósitos, compras en tienda, conversiones y ajustes de Soul Coins."
                : "Jugadas en Ruleta, Raspadito, Cajas, Doble o Nada, boletos de Rifa, Racha Diaria y ajustes de Soul Bits."}
            </p>
          </div>
          {selectedUserId && (
            <ActionButton
              variant="hairline"
              className="px-3 py-1 text-xs"
              onClick={() => setSelectedUserId(null)}
            >
              Ver todos
            </ActionButton>
          )}
        </div>

        {activeTab === "soul_coins" ? (
          filteredWalletTxs.length > 0 ? (
            <div className="space-y-2">
              {filteredWalletTxs.map((tx) => {
                const pos = Number(tx.amount_usd) >= 0;
                return (
                  <div
                    key={tx.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      {pos ? (
                        <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 text-[var(--accent-primary)]" />
                      )}
                      <div>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {profileNameMap.get(tx.user_id) ?? tx.user_id.slice(0, 8)} ·{" "}
                          <span className="font-mono text-[var(--accent-yellow)]">{tx.tx_type}</span>
                        </p>
                        <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {tx.notes || tx.reference_id || "Sin nota"} ·{" "}
                          {new Date(tx.created_at).toLocaleString("es-VE")}
                        </p>
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className={pos ? "font-bold text-emerald-400" : "font-bold text-[var(--accent-primary)]"}>
                        {pos ? "+" : ""}
                        {Number(tx.amount_usd).toFixed(2)} SC
                      </span>
                      <span className="block text-[10px] text-[var(--ink-muted)]">
                        Saldo: {Number(tx.balance_after).toFixed(2)} SC
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="font-mono text-xs text-[var(--ink-muted)]">
              Sin movimientos de Soul Coins registrados.
            </p>
          )
        ) : filteredSbMovs.length > 0 ? (
          <div className="space-y-2">
            {filteredSbMovs.map((m) => {
              const pos = m.monto_sb >= 0;
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    {pos ? (
                      <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4 text-[var(--accent-primary)]" />
                    )}
                    <div>
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {profileNameMap.get(m.user_id) ?? m.user_id.slice(0, 8)} ·{" "}
                        <span className="font-mono uppercase text-[var(--accent-pink)]">{m.tipo}</span>{" "}
                        <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                          ({m.saldo_tipo})
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                        {m.descripcion || "Movimiento"} ·{" "}
                        {new Date(m.created_at).toLocaleString("es-VE")}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className={pos ? "font-bold text-emerald-400" : "font-bold text-[var(--accent-primary)]"}>
                      {pos ? "+" : ""}
                      {formatSb(m.monto_sb)}
                    </span>
                    <span className="block text-[10px] text-[var(--ink-muted)]">
                      Saldo: {formatSb(m.saldo_despues)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="font-mono text-xs text-[var(--ink-muted)]">
            Sin movimientos de Soul Bits registrados.
          </p>
        )}
      </section>

      {/* Modal de Ajuste Manual Auditado */}
      {adjustUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <div>
                <h2 className="font-[var(--font-display)] text-2xl font-bold">
                  Ajustar {activeTab === "soul_coins" ? "Soul Coins" : "Soul Bits"}
                </h2>
                <p className="font-mono text-xs text-[var(--accent-yellow)]">
                  Cliente: {adjustUser.display_name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setAdjustUser(null)}
                className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAdjust} className="mt-4 space-y-4">
              {activeTab === "soul_bits" && (
                <label className="block space-y-1 text-xs">
                  <span className="font-mono uppercase text-[var(--ink-muted)]">Tipo de saldo SB</span>
                  <select
                    value={adjustSubtipo}
                    onChange={(e) => setAdjustSubtipo(e.target.value as "comprado" | "bono")}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
                  >
                    <option value="comprado">Soul Bits Comprados (sin restricciones)</option>
                    <option value="bono">Soul Bits Bono (racha / promocional)</option>
                  </select>
                </label>
              )}

              <label className="block space-y-1 text-xs">
                <span className="font-mono uppercase text-[var(--ink-muted)]">
                  Monto (+ sumar / - restar) · 1.00 = $1.00 USD
                </span>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  placeholder="Ej. 5.00 ó -1.25"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-base tabular-nums"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-mono uppercase text-[var(--ink-muted)]">
                  Motivo (queda en auditoría) *
                </span>
                <input
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="Ej. Recarga manual verificada / Premio evento"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <ActionButton variant="hairline" onClick={() => setAdjustUser(null)}>
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="tactile" disabled={submitting}>
                  {submitting ? "Aplicando..." : "Aplicar Ajuste"}
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
