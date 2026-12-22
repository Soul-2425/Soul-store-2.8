"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/ui/action-button";

export default function AdminSandboxPage() {
  const [testType, setTestType] = useState<
    "API_ONLY" | "PAYMENT_VERIFIER_ONLY" | "SYNC_PAYMENT_TO_API"
  >("SYNC_PAYMENT_TO_API");
  const [txId, setTxId] = useState("SIM-OK-99887766");
  const [sku, setSku] = useState("MOCK-FF-100");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [running, setRunning] = useState(false);

  const runTest = async () => {
    setRunning(true);
    try {
      const res = await fetch("/api/sandbox/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testType,
          paymentVerifierCode: "BINANCE_PAY_USDT",
          testInputPayload: {
            transactionId: txId,
            expectedAmountUsd: 5,
            externalSku: sku,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error en sandbox");
      setResult(data.run);
      toast.success(`Prueba finalizada: ${data.run?.overall_status}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <span className="font-mono text-xs uppercase text-[var(--accent-yellow)]">
          Entorno Aislado
        </span>
        <h1 className="font-[var(--font-display)] text-3xl font-bold">
          Laboratorio de Pruebas / Sandbox
        </h1>
      </div>

      <div className="max-w-2xl space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <select
          value={testType}
          onChange={(e) =>
            setTestType(
              e.target.value as "API_ONLY" | "PAYMENT_VERIFIER_ONLY" | "SYNC_PAYMENT_TO_API"
            )
          }
          className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm"
        >
          <option value="SYNC_PAYMENT_TO_API">Sincronización 2-en-1 (Pago → API)</option>
          <option value="PAYMENT_VERIFIER_ONLY">Solo Verificador Binance Pay</option>
          <option value="API_ONLY">Solo Proveedor API</option>
        </select>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={txId}
            onChange={(e) => setTxId(e.target.value)}
            placeholder="Transaction ID simulado"
            className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
          />
          <input
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="SKU Proveedor"
            className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
          />
        </div>

        <ActionButton variant="highlight" disabled={running} onClick={runTest}>
          <FlaskConical className="h-4 w-4" />
          <span>{running ? "Ejecutando..." : "Ejecutar Prueba Aislada"}</span>
        </ActionButton>

        {result && (
          <pre className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--surface-base)] p-4 font-mono text-xs text-[var(--ink-primary)]">
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
