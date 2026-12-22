"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ScanLine, Wallet } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type WalletTx = Database["public"]["Tables"]["wallet_transactions"]["Row"];

export function WalletClient({
  initialBalanceUsd,
  transactions,
  binanceEnabled,
  binancePayId,
}: {
  initialBalanceUsd: number;
  transactions: WalletTx[];
  binanceEnabled: boolean;
  binancePayId: string;
}) {
  const [balance, setBalance] = useState(initialBalanceUsd);
  const [txId, setTxId] = useState("");
  const [amount, setAmount] = useState("10");
  const [verifying, setVerifying] = useState(false);

  const handleOcrUpload = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    toast.info("Leyendo comprobante con OCR...");
    const res = await fetch("/api/binance-pay/ocr", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      toast.error(data.userMessage ?? "No se pudo leer el comprobante");
      return;
    }
    setTxId(data.transactionId ?? "");
    if (data.amount) setAmount(String(data.amount));
    toast.success(`ID detectado: ${data.transactionId}`);
  };

  const handleVerifyDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    try {
      const res = await fetch("/api/binance-pay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionId: txId,
          flowType: "WALLET_DEPOSIT",
          expectedAmountUsd: Number(amount),
          sourceType: "MANUAL_ID",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        toast.error(data.userMessage ?? data.error ?? "No se pudo verificar");
        return;
      }
      if (typeof data.newBalanceUsd === "number") {
        setBalance(data.newBalanceUsd);
      }
      setTxId("");
      toast.success("Saldo acreditado exitosamente");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="space-y-5 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase text-[var(--accent-yellow)]">
            Billetera Interna Soul Store
          </span>
          <Wallet className="h-5 w-5 text-[var(--accent-primary)]" />
        </div>
        <p className="font-mono text-4xl font-bold tabular-nums text-[var(--ink-primary)]">
          ${balance.toFixed(2)} <span className="text-base text-[var(--accent-yellow)]">USD</span>
        </p>

        <form onSubmit={handleVerifyDeposit} className="space-y-4 border-t border-[var(--border-hairline)] pt-5">
          <h2 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
            Recargar con Binance Pay
          </h2>
          <p className="font-mono text-xs text-[var(--ink-muted)]">
            Pay ID destino: <strong className="text-[var(--ink-primary)]">{binancePayId}</strong>{" "}
            {!binanceEnabled && (
              <span className="ml-1 text-[var(--accent-pink)]">(Activación en Fase Final)</span>
            )}
          </p>

          <label className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Transaction ID / Order ID
            </span>
            <input
              required
              value={txId}
              onChange={(e) => setTxId(e.target.value)}
              placeholder="Ej. 3085421987456123"
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)]"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
              Monto (USDT)
            </span>
            <input
              required
              type="number"
              step="0.01"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm tabular-nums text-[var(--ink-primary)]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2.5 text-xs text-[var(--ink-muted)] hover:border-[var(--accent-yellow)] hover:text-[var(--ink-primary)]">
            <ScanLine className="h-4 w-4 text-[var(--accent-pink)]" />
            <span>O sube captura para autocompletar con OCR</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleOcrUpload(f);
              }}
            />
          </label>

          <ActionButton type="submit" variant="highlight" disabled={verifying} className="w-full">
            {verifying ? "Verificando..." : "Validar y Acreditar Saldo"}
          </ActionButton>
        </form>
      </section>

      <section className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <h2 className="mb-4 font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
          Movimientos Contables
        </h2>
        {transactions.length > 0 ? (
          <div className="space-y-2">
            {transactions.map((tx) => {
              const positive = tx.amount_usd >= 0;
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    {positive ? (
                      <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4 text-[var(--accent-primary)]" />
                    )}
                    <div>
                      <p className="font-semibold text-[var(--ink-primary)]">{tx.tx_type}</p>
                      <p className="font-mono text-xs text-[var(--ink-muted)]">
                        {tx.notes || tx.reference_id || "Movimiento"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      positive ? "text-emerald-400" : "text-[var(--accent-primary)]"
                    }`}
                  >
                    {positive ? "+" : ""}
                    {Number(tx.amount_usd).toFixed(2)} USD
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="font-mono text-xs text-[var(--ink-muted)]">
            Aún no tienes movimientos registrados en tu billetera.
          </p>
        )}
      </section>
    </div>
  );
}
