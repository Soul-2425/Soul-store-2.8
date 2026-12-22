"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type VerifiedTx = Database["public"]["Tables"]["verified_binance_tx"]["Row"];

export default function AdminBinancePayPage() {
  const [isEnabled, setIsEnabled] = useState(false);
  const [payId, setPayId] = useState("");
  const [email, setEmail] = useState("");
  const [tolerance, setTolerance] = useState("0.01");
  const [ocrEnabled, setOcrEnabled] = useState(true);
  const [txs, setTxs] = useState<VerifiedTx[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("binance_pay_config")
      .select("*")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setIsEnabled(data.is_enabled);
        setPayId(data.pay_id);
        setEmail(data.binance_email ?? "");
        setTolerance(String(data.amount_tolerance_cents));
        setOcrEnabled(data.ocr_enabled);
      });

    supabase
      .from("verified_binance_tx")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data) setTxs(data);
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase
      .from("binance_pay_config")
      .update({
        is_enabled: isEnabled,
        pay_id: payId,
        binance_email: email || null,
        amount_tolerance_cents: Number(tolerance),
        ocr_enabled: ocrEnabled,
      })
      .eq("id", 1);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Configuración Binance Pay guardada");
  };

  const filtered = txs.filter(
    (t) =>
      !search.trim() ||
      t.id.toLowerCase().includes(search.toLowerCase()) ||
      (t.order_number ?? "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <span className="font-mono text-xs uppercase text-[var(--accent-pink)]">
          APIs Reales Bloqueadas Hasta Fase Final
        </span>
        <h1 className="font-[var(--font-display)] text-3xl font-bold">
          Verificador Automático Binance Pay
        </h1>
      </div>

      <form
        onSubmit={handleSave}
        className="grid gap-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 sm:grid-cols-2"
      >
        <label className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 sm:col-span-2">
          <span className="text-sm font-semibold">Activar verificación automática Binance Pay</span>
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={(e) => setIsEnabled(e.target.checked)}
          />
        </label>

        <label className="space-y-1">
          <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">Binance Pay ID</span>
          <input
            value={payId}
            onChange={(e) => setPayId(e.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm"
          />
        </label>

        <label className="space-y-1">
          <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">Correo Asociado</span>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
          />
        </label>

        <label className="space-y-1">
          <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
            Tolerancia (USDT)
          </span>
          <input
            type="number"
            step="0.01"
            value={tolerance}
            onChange={(e) => setTolerance(e.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm tabular-nums"
          />
        </label>

        <label className="flex items-center gap-2 pt-5 text-sm">
          <input
            type="checkbox"
            checked={ocrEnabled}
            onChange={(e) => setOcrEnabled(e.target.checked)}
          />
          <span>Habilitar OCR en capturas</span>
        </label>

        <div className="sm:col-span-2">
          <ActionButton type="submit" variant="tactile">
            Guardar Configuración
          </ActionButton>
        </div>
      </form>

      <section className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-[var(--font-display)] text-xl font-bold">
            Historial Anti-Reuso (verified_binance_tx)
          </h2>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar Transaction ID o Soul-000000"
            className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-1.5 font-mono text-xs"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--ink-muted)]">
              <tr>
                <th className="py-2">Transaction ID</th>
                <th className="py-2">Flujo</th>
                <th className="py-2">Orden</th>
                <th className="py-2">Monto</th>
                <th className="py-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="py-2 text-[var(--accent-yellow)]">{t.id}</td>
                  <td className="py-2">{t.flow_type}</td>
                  <td className="py-2">{t.order_number || "—"}</td>
                  <td className="py-2 tabular-nums">
                    {t.amount_detected} {t.currency}
                  </td>
                  <td className="py-2 text-emerald-400">{t.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
