"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/ui/action-button";
import {
  DEFAULT_P2P_FILTERS,
  MXN_PAY_TYPES,
  VES_PAY_TYPES,
  type BinanceP2PAllFilters,
  type BinanceP2PFilterConfig,
  type BinanceP2PQueryResult,
} from "@/lib/binance/p2p";

function FilterPanel({
  fiat,
  title,
  payOptions,
  config,
  onChange,
  preview,
}: {
  fiat: "VES" | "MXN";
  title: string;
  payOptions: ReadonlyArray<{ code: string; label: string }>;
  config: BinanceP2PFilterConfig;
  onChange: (patch: Partial<BinanceP2PFilterConfig>) => void;
  preview: BinanceP2PQueryResult | null;
}) {
  const togglePayType = (code: string) => {
    const exists = config.payTypes.includes(code);
    onChange({
      payTypes: exists
        ? config.payTypes.filter((c) => c !== code)
        : [...config.payTypes, code],
    });
  };

  return (
    <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
        <h2 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
          {title}
        </h2>
        {preview && (
          <span className="border border-[var(--accent-yellow)] bg-[var(--surface-base)] px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-[var(--accent-yellow)]">
            Real: {preview.finalPriceWithMargin.toFixed(2)} {fiat}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs">
          <span className="block font-mono uppercase text-[var(--ink-muted)]">Tipo Operación</span>
          <select
            value={config.tradeType}
            onChange={(e) => onChange({ tradeType: e.target.value as "BUY" | "SELL" })}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-primary)]"
          >
            <option value="BUY">BUY (Comprar USDT)</option>
            <option value="SELL">SELL (Vender USDT)</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="block font-mono uppercase text-[var(--ink-muted)]">
            Monto Operación ({fiat})
          </span>
          <input
            type="number"
            min="0"
            value={config.transAmount}
            onChange={(e) => onChange({ transAmount: e.target.value })}
            placeholder={fiat === "VES" ? "Ej. 5000" : "Ej. 1000"}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs tabular-nums text-[var(--ink-primary)]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="block font-mono uppercase text-[var(--ink-muted)]">
            Anuncios a promediar
          </span>
          <select
            value={config.rows}
            onChange={(e) => onChange({ rows: Number(e.target.value) })}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs tabular-nums text-[var(--ink-primary)]"
          >
            {[5, 10, 15, 20].map((n) => (
              <option key={n} value={n}>
                Top {n} ofertas
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="block font-mono uppercase text-[var(--ink-muted)]">
            Ajuste / Margen (%)
          </span>
          <input
            type="number"
            step="0.1"
            value={config.marginPercent}
            onChange={(e) => onChange({ marginPercent: Number(e.target.value) })}
            placeholder="0"
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs tabular-nums text-[var(--ink-primary)]"
          />
        </label>
      </div>

      {/* Métodos de pago Binance P2P */}
      <div className="space-y-2">
        <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
          Métodos de Pago Binance P2P (vacío = todos)
        </span>
        <div className="flex flex-wrap gap-2">
          {payOptions.map((opt) => {
            const active = config.payTypes.includes(opt.code);
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => togglePayType(opt.code)}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-1 font-mono text-xs ${
                  active
                    ? "border-[var(--accent-yellow)] bg-[var(--accent-primary)] text-[var(--ink-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--surface-base)] text-[var(--ink-muted)] hover:border-[var(--accent-yellow)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Flags de anunciante */}
      <div className="flex flex-wrap gap-5 pt-1 text-xs text-[var(--ink-primary)]">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={config.publisherType === "merchant"}
            onChange={(e) =>
              onChange({ publisherType: e.target.checked ? "merchant" : null })
            }
          />
          <span>Solo comerciantes verificados</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={config.proMerchantAds}
            onChange={(e) => onChange({ proMerchantAds: e.target.checked })}
          />
          <span>Solo Merchant Pro</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={config.shieldMerchantAds}
            onChange={(e) => onChange({ shieldMerchantAds: e.target.checked })}
          />
          <span>Solo anuncios Shield</span>
        </label>
      </div>

      {/* Vista previa de ofertas reales obtenidas */}
      {preview && (
        <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3">
          <div className="flex flex-wrap justify-between gap-2 font-mono text-xs text-[var(--ink-muted)]">
            <span>
              Promedio base: <strong className="text-[var(--ink-primary)]">{preview.averagePrice.toFixed(2)}</strong>
            </span>
            <span>
              Mín: {preview.minPrice.toFixed(2)} · Máx: {preview.maxPrice.toFixed(2)} ({preview.offersCount} anuncios)
            </span>
          </div>
          <div className="max-h-48 overflow-auto border border-[var(--border-hairline)] bg-[var(--surface-base)]">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="border-b border-[var(--border-hairline)] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-3 py-1.5">Precio</th>
                  <th className="px-3 py-1.5">Anunciante</th>
                  <th className="px-3 py-1.5">Límites ({fiat})</th>
                  <th className="px-3 py-1.5">Métodos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {preview.offers.map((o, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-1.5 font-bold tabular-nums text-[var(--accent-yellow)]">
                      {o.price.toFixed(2)}
                    </td>
                    <td className="px-3 py-1.5 text-[var(--ink-primary)]">
                      {o.merchant} ({o.finishRate}%)
                    </td>
                    <td className="px-3 py-1.5 tabular-nums text-[var(--ink-muted)]">
                      {o.minAmount.toLocaleString()} – {o.maxAmount.toLocaleString()}
                    </td>
                    <td className="px-3 py-1.5 text-[var(--ink-muted)]">
                      {o.payMethods.slice(0, 2).join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

export default function AdminP2PPage() {
  const [modoAuto, setModoAuto] = useState(true);
  const [tasaVes, setTasaVes] = useState("55.00");
  const [tasaMxn, setTasaMxn] = useState("20.50");
  const [updatedAt, setUpdatedAt] = useState("");
  const [filters, setFilters] = useState<BinanceP2PAllFilters>(DEFAULT_P2P_FILTERS);
  const [vesPreview, setVesPreview] = useState<BinanceP2PQueryResult | null>(null);
  const [mxnPreview, setMxnPreview] = useState<BinanceP2PQueryResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    fetch("/api/p2p")
      .then((r) => r.json())
      .then(({ config }) => {
        if (!config) return;
        setModoAuto(Boolean(config.modo_automatico));
        setTasaVes(String(config.tasa_ves));
        setTasaMxn(String(config.tasa_mxn));
        setUpdatedAt(config.ultima_actualizacion ?? "");
        if (config.filters_json) {
          setFilters(config.filters_json);
        }
      });
  }, []);

  const updateFilter = (fiat: "VES" | "MXN", patch: Partial<BinanceP2PFilterConfig>) => {
    setFilters((prev) => ({
      ...prev,
      [fiat]: { ...prev[fiat], ...patch },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/p2p", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modo_automatico: modoAuto,
          tasa_ves: Number(tasaVes),
          tasa_mxn: Number(tasaMxn),
          filters_json: filters,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error guardando configuración");
      setUpdatedAt(data.config.ultima_actualizacion);
      toast.success("Configuración y filtros P2P guardados");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  };

  const handleSyncLive = async (applyToDb: boolean) => {
    setSyncing(true);
    try {
      const res = await fetch("/api/p2p", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters_json: filters, applyToDb }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error consultando Binance P2P");
      setVesPreview(data.vesResult);
      setMxnPreview(data.mxnResult);
      if (applyToDb && data.config) {
        setTasaVes(String(data.config.tasa_ves));
        setTasaMxn(String(data.config.tasa_mxn));
        setUpdatedAt(data.config.ultima_actualizacion);
        toast.success(
          `Tasas reales sincronizadas: VES ${data.config.tasa_ves} · MXN ${data.config.tasa_mxn}`
        );
      } else {
        toast.success("Vista previa real de Binance P2P cargada");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error consultando Binance P2P");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
          Sistema P2P — El Suiche Manual
        </h1>
        <div className="flex flex-wrap gap-2">
          <ActionButton
            variant="hairline"
            disabled={syncing}
            onClick={() => handleSyncLive(false)}
          >
            Previsualizar Ofertas
          </ActionButton>
          <ActionButton
            variant="highlight"
            disabled={syncing}
            onClick={() => handleSyncLive(true)}
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Consultando..." : "Sincronizar Tasas Reales Ahora"}</span>
          </ActionButton>
        </div>
      </div>

      {/* Suiche principal + tasas activas */}
      <form
        onSubmit={handleSave}
        className="space-y-5 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6"
      >
        <label className="flex cursor-pointer items-center justify-between border border-[var(--accent-yellow)] bg-[var(--surface-base)] p-4">
          <div>
            <span className="block font-semibold text-[var(--ink-primary)]">
              Bot Automático Binance P2P (cada 15 min)
            </span>
            <span className="font-mono text-xs text-[var(--ink-muted)]">
              {modoAuto
                ? "ENCENDIDO — Inputs manuales bloqueados"
                : "APAGADO — Modo Override Manual activo"}
            </span>
          </div>
          <input
            type="checkbox"
            checked={modoAuto}
            onChange={(e) => setModoAuto(e.target.checked)}
            className="h-5 w-5 accent-[var(--accent-primary)]"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Tasa VES Vigente
            </span>
            <input
              type="number"
              step="0.01"
              disabled={modoAuto}
              value={tasaVes}
              onChange={(e) => setTasaVes(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xl font-bold tabular-nums text-[var(--accent-yellow)] disabled:opacity-60"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Tasa MXN Vigente
            </span>
            <input
              type="number"
              step="0.01"
              disabled={modoAuto}
              value={tasaMxn}
              onChange={(e) => setTasaMxn(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xl font-bold tabular-nums text-[var(--accent-yellow)] disabled:opacity-60"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="font-mono text-xs text-[var(--ink-muted)]">
            Última actualización:{" "}
            {updatedAt ? new Date(updatedAt).toLocaleString("es-VE") : "Pendiente"}
          </span>
          <ActionButton type="submit" variant="tactile" disabled={saving}>
            {saving ? "Guardando..." : "Guardar Configuración y Filtros"}
          </ActionButton>
        </div>
      </form>

      {/* Filtros avanzados Binance P2P */}
      <FilterPanel
        fiat="VES"
        title="Filtros Binance P2P — Venezuela (VES)"
        payOptions={VES_PAY_TYPES}
        config={filters.VES}
        onChange={(patch) => updateFilter("VES", patch)}
        preview={vesPreview}
      />

      <FilterPanel
        fiat="MXN"
        title="Filtros Binance P2P — México (MXN)"
        payOptions={MXN_PAY_TYPES}
        config={filters.MXN}
        onChange={(patch) => updateFilter("MXN", patch)}
        preview={mxnPreview}
      />
    </div>
  );
}
