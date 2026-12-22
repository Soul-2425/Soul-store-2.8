"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Plus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useCurrency } from "@/lib/context/currency-context";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type PaymentMethod = Database["public"]["Tables"]["payment_methods"]["Row"];
type CurrencyRow = Database["public"]["Tables"]["currencies"]["Row"];

const QUICK_PACKS = [1, 2.5, 5, 10];

export function BuySoulBitsModal({
  open,
  onClose,
  userId,
  userName,
  paymentMethods,
  currencies,
}: {
  open: boolean;
  onClose: () => void;
  userId: string | null;
  userName: string;
  paymentMethods: PaymentMethod[];
  currencies: CurrencyRow[];
}) {
  const { selected, formatFromUsd, getActiveRate } = useCurrency();
  const [sbAmount, setSbAmount] = useState("2.50");
  const [selectedMethodName, setSelectedMethodName] = useState("");
  const [reference, setReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeCurrencyRow = currencies.find((c) => c.code === selected.code);
  const filteredMethods = useMemo(
    () =>
      paymentMethods.filter(
        (m) => m.is_active && (!activeCurrencyRow || m.currency_id === activeCurrencyRow.id)
      ),
    [paymentMethods, activeCurrencyRow]
  );

  const activeMethod =
    filteredMethods.find((m) => m.name === selectedMethodName) ?? filteredMethods[0] ?? null;

  if (!open) return null;

  const parsedSb = Math.max(0, Number(sbAmount) || 0);
  const rate = getActiveRate(selected.code);
  const localAmount = Number((parsedSb * rate).toFixed(2));

  const handleCopy = async (label: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedKey(label);
    toast.success(`${label} copiado`);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      toast.error("Debes iniciar sesión para comprar Soul Bits.");
      return;
    }
    if (parsedSb < 0.1) {
      toast.error("El monto mínimo de recarga es 0.10 SB.");
      return;
    }
    if (!activeMethod) {
      toast.error(`No hay métodos de pago activos para ${selected.code}.`);
      return;
    }
    if (!receiptFile) {
      toast.error("Adjunta la captura del comprobante de pago.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const ext = receiptFile.name.split(".").pop() || "png";
      const filePath = `${userId}/sb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("receipts")
        .upload(filePath, receiptFile, { upsert: false });

      if (uploadErr) {
        throw new Error(`No se pudo subir el comprobante: ${uploadErr.message}`);
      }

      const { error: insertErr } = await supabase.from("virtual_currency_recharges").insert({
        user_id: userId,
        user_name: userName,
        target_currency: "soul_bits",
        amount_usd: parsedSb,
        paid_currency_code: selected.code,
        exchange_rate_applied: rate,
        paid_local_amount: localAmount,
        payment_method: activeMethod.name,
        payment_reference: reference.trim() || null,
        payment_receipt_key: filePath,
      });

      if (insertErr) throw insertErr;

      toast.success(
        `Solicitud enviada por ${parsedSb.toFixed(2)} SB (${formatFromUsd(parsedSb)}). En breve se acreditará.`
      );
      setReceiptFile(null);
      setReference("");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error enviando la solicitud");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto border-2 border-[var(--accent-yellow)] bg-[var(--surface-elevated)] p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <div>
            <h2 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
              Comprar Soul Bits
            </h2>
            <p className="font-mono text-xs text-[var(--accent-yellow)]">
              Moneda activa: {selected.flag_emoji} {selected.code} (1.00 SB = $1.00 USD)
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Paquetes rápidos + monto personalizado */}
          <div className="space-y-2.5">
            <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
              1. Elige cuántos Soul Bits quieres comprar
            </span>
            <div className="grid grid-cols-4 gap-2">
              {QUICK_PACKS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSbAmount(amt.toFixed(2))}
                  className={`cursor-pointer border py-2 font-mono text-xs font-bold tabular-nums ${
                    Number(sbAmount) === amt
                      ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)] text-[var(--accent-yellow-ink)]"
                      : "border-[var(--border-hairline)] bg-[var(--surface-base)] text-[var(--ink-primary)] hover:border-[var(--accent-yellow)]"
                  }`}
                >
                  {amt.toFixed(2)} SB
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2.5">
              <input
                type="number"
                step="0.01"
                min="0.10"
                value={sbAmount}
                onChange={(e) => setSbAmount(e.target.value)}
                className="w-32 bg-transparent font-mono text-lg font-bold tabular-nums text-[var(--ink-primary)] focus:outline-none"
              />
              <span className="font-mono text-sm font-bold tabular-nums text-[var(--accent-yellow)]">
                Total: {formatFromUsd(parsedSb)}
              </span>
            </div>
          </div>

          {/* Métodos de pago configurados para la moneda seleccionada */}
          <div className="space-y-2.5">
            <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
              2. Método de Pago ({selected.code})
            </span>

            {filteredMethods.length > 0 ? (
              <div className="space-y-2.5">
                {filteredMethods.map((m) => {
                  const isSel = activeMethod?.id === m.id;
                  const details = (m.payment_details ?? {}) as Record<string, string>;
                  return (
                    <div
                      key={m.id}
                      onClick={() => setSelectedMethodName(m.name)}
                      className={`cursor-pointer border p-3.5 ${
                        isSel
                          ? "border-[var(--accent-primary)] bg-[var(--surface-base)]"
                          : "border-[var(--border-hairline)] bg-[var(--surface-base)]/50"
                      }`}
                    >
                      <p className="text-sm font-bold text-[var(--ink-primary)]">{m.name}</p>
                      {m.instructions && (
                        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{m.instructions}</p>
                      )}
                      {isSel && Object.keys(details).length > 0 && (
                        <div className="mt-2.5 space-y-1.5">
                          {Object.entries(details).map(([k, v]) => (
                            <div
                              key={k}
                              className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5 font-mono text-xs"
                            >
                              <span>
                                <strong className="text-[var(--ink-muted)]">{k}:</strong> {String(v)}
                              </span>
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  handleCopy(k, String(v));
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 text-[var(--accent-yellow)] hover:underline"
                              >
                                {copiedKey === k ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                <span>Copiar</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="border border-dashed border-[var(--border-hairline)] p-3 font-mono text-xs text-[var(--ink-muted)]">
                No hay métodos de pago configurados para {selected.code}. Cambia tu moneda en la barra superior.
              </p>
            )}
          </div>

          {/* Referencia + Comprobante obligatorio */}
          <div className="space-y-3">
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Referencia / últimos dígitos (opcional)"
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
            />
            <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--accent-primary)] bg-[var(--surface-base)] px-4 py-4 text-xs text-[var(--ink-primary)] hover:border-[var(--accent-yellow)]">
              <Upload className="h-4 w-4 text-[var(--accent-yellow)]" />
              <span>
                {receiptFile ? receiptFile.name : "Subir comprobante de pago (Obligatorio)"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <ActionButton variant="hairline" onClick={onClose}>
              Cancelar
            </ActionButton>
            <ActionButton
              type="submit"
              variant="tactile"
              disabled={submitting || filteredMethods.length === 0}
            >
              <Plus className="h-4 w-4" />
              <span>{submitting ? "Enviando..." : `Solicitar ${parsedSb.toFixed(2)} SB`}</span>
            </ActionButton>
          </div>
        </form>
      </div>
    </div>
  );
}

