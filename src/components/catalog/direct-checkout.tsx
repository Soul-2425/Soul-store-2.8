"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Copy, Tag, Upload, UserCheck, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useCurrency } from "@/lib/context/currency-context";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type CatalogNode = Database["public"]["Tables"]["catalog_nodes"]["Row"];
type PaymentMethod = Database["public"]["Tables"]["payment_methods"]["Row"];
type CurrencyRow = Database["public"]["Tables"]["currencies"]["Row"];

interface RequiredFieldDef {
  name: string;
  label: string;
  type?: string;
  inputMode?: "numbers" | "letters" | "alphanumeric" | "email" | "password" | "text";
  required?: boolean;
}

function sanitizeByInputMode(value: string, mode?: RequiredFieldDef["inputMode"]): string {
  if (mode === "numbers") return value.replace(/[^0-9]/g, "");
  if (mode === "letters") return value.replace(/[^a-zA-ZÀ-ÿ\s]/g, "");
  if (mode === "alphanumeric") return value.replace(/[^a-zA-Z0-9À-ÿ\s]/g, "");
  return value;
}

function getInputHint(mode?: RequiredFieldDef["inputMode"]): string {
  if (mode === "numbers") return "Solo números";
  if (mode === "letters") return "Solo letras";
  if (mode === "alphanumeric") return "Números y letras";
  if (mode === "email") return "correo@ejemplo.com";
  if (mode === "password") return "••••••••";
  return "";
}

async function computeFileSha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function DirectCheckout({
  node,
  paymentMethods,
  currencies,
  stockCount,
  userEmail,
  userDisplayName,
  userId,
  walletBalanceUsd,
  fixedLocalPrices,
  currencyBaseUsdOverrides,
}: {
  node: CatalogNode;
  paymentMethods: PaymentMethod[];
  currencies: CurrencyRow[];
  stockCount: number | null;
  userEmail: string;
  userDisplayName?: string;
  userId: string | null;
  walletBalanceUsd: number;
  fixedLocalPrices?: Record<string, number>;
  currencyBaseUsdOverrides?: Record<string, number>;
}) {
  const router = useRouter();
  const { selected, formatFromUsd, getActiveRate } = useCurrency();

  const requiredFields = useMemo<RequiredFieldDef[]>(() => {
    const raw = node.required_fields;
    if (Array.isArray(raw)) {
      return raw as unknown as RequiredFieldDef[];
    }
    return [];
  }, [node.required_fields]);

  const activeCurrencyRow = currencies.find((c) => c.code === selected.code);
  const filteredMethods = useMemo(
    () =>
      paymentMethods.filter(
        (m) => !activeCurrencyRow || m.currency_id === activeCurrencyRow.id
      ),
    [paymentMethods, activeCurrencyRow]
  );

  const [customerEmail, setCustomerEmail] = useState(userEmail);
  const [region, setRegion] = useState(node.available_regions?.[0] ?? "");
  const [serviceCreds, setServiceCreds] = useState<Record<string, string>>({});
  const [selectedMethod, setSelectedMethod] = useState<string>(
    filteredMethods[0]?.name ?? "Pago Manual"
  );
  const [paymentReference, setPaymentReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [useWallet, setUseWallet] = useState(false);

  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState<number>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Validación de ID de jugador contra Hexz Recargas API
  const supportsPlayerValidation = Boolean(node.provider_id && node.external_provider_sku);
  const [validatingPlayer, setValidatingPlayer] = useState(false);
  const [playerCheck, setPlayerCheck] = useState<{
    status: string;
    valid?: boolean;
    player_name?: string;
    region?: string;
    error?: string;
  } | null>(null);

  const findPlayerIdValue = () => {
    for (const [k, v] of Object.entries(serviceCreds)) {
      const lower = k.toLowerCase();
      if (
        v?.trim() &&
        (lower === "id" ||
          lower === "uid" ||
          lower.includes("player") ||
          lower.includes("jugador") ||
          lower.includes("cuenta"))
      ) {
        return v.trim();
      }
    }
    const firstVal = Object.values(serviceCreds).find((v) => v?.trim());
    return firstVal?.trim() || "";
  };

  const findZoneValue = () => {
    for (const [k, v] of Object.entries(serviceCreds)) {
      const lower = k.toLowerCase();
      if (v?.trim() && (lower.includes("zone") || lower.includes("zona") || lower.includes("server"))) {
        return v.trim();
      }
    }
    return undefined;
  };

  const handleValidatePlayerId = async () => {
    const pid = findPlayerIdValue();
    if (!pid) {
      toast.error("Escribe primero tu ID de jugador para validarlo.");
      return;
    }
    setValidatingPlayer(true);
    setPlayerCheck(null);
    try {
      const res = await fetch("/api/providers/hexz/validate-player", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catalogNodeId: node.id,
          playerId: pid,
          zone: findZoneValue(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "No se pudo validar el ID";
        setPlayerCheck({ status: "error", valid: false, error: msg });
        toast.error(msg);
        return;
      }
      setPlayerCheck(data.result);
      if (data.result?.valid) {
        toast.success(
          `Jugador verificado: ${data.result.player_name ?? pid}${data.result.region ? ` (${data.result.region})` : ""}`,
        );
      } else if (data.result?.status === "not_found") {
        toast.error("Ese ID de jugador no existe. Revísalo antes de pagar.");
      } else {
        toast.warning(`Estado de validación: ${data.result?.status ?? "no verificado"}`);
      }
    } catch {
      toast.error("Error de conexión al validar el ID.");
    } finally {
      setValidatingPlayer(false);
    }
  };

  const selectedCodeUpper = selected.code.toUpperCase();
  const baseUsd =
    typeof currencyBaseUsdOverrides?.[selectedCodeUpper] === "number" &&
    Number.isFinite(currencyBaseUsdOverrides[selectedCodeUpper])
      ? currencyBaseUsdOverrides[selectedCodeUpper]
      : Number(node.price ?? 0);
  const discountedUsd = Math.max(0, Number((baseUsd * (1 - couponDiscount / 100)).toFixed(4)));
  const activeRate = getActiveRate(selected.code);
  const fixedLocalBase = fixedLocalPrices?.[selectedCodeUpper];
  const hasFixedLocal = typeof fixedLocalBase === "number" && Number.isFinite(fixedLocalBase);
  const discountedLocalFixed = hasFixedLocal
    ? Math.max(0, Number((fixedLocalBase * (1 - couponDiscount / 100)).toFixed(2)))
    : null;
  const outOfStock = node.uses_stock_storage && (stockCount ?? 0) < 1;

  const handleCopy = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(label);
    toast.success(`${label} copiado`);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleValidateCoupon = async () => {
    if (!couponCode.trim()) return;
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode }),
    });
    const data = await res.json();
    if (!res.ok || !data.valid) {
      setCouponDiscount(0);
      toast.error(data.error ?? "Cupón inválido");
      return;
    }
    setCouponDiscount(Number(data.coupon.discountPercent ?? 0));
    toast.success(`Cupón aplicado (${data.coupon.discountPercent ?? 0}% descuento)`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (outOfStock) {
      toast.error("Sin stock disponible en bodega digital.");
      return;
    }
    if (!useWallet && !receiptFile) {
      toast.error("El comprobante de pago es estrictamente obligatorio.");
      return;
    }

    setSubmitting(true);
    try {
      let receiptKey = "WALLET_INTERNAL";
      let receiptSha256: string | undefined;

      if (!useWallet && receiptFile) {
        receiptSha256 = await computeFileSha256(receiptFile);
        const supabase = createClient();
        const folder = userId ?? "guest";
        const ext = receiptFile.name.split(".").pop() || "png";
        const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from("receipts")
          .upload(path, receiptFile, { upsert: false });

        if (uploadErr) {
          throw new Error(
            "No se pudo subir el comprobante (inicia sesión si el bucket privado lo exige)."
          );
        }
        receiptKey = path;
      }

      const resolvedName =
        userDisplayName?.trim() ||
        customerEmail.split("@")[0]?.trim() ||
        "Cliente";

      const res = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catalogNodeId: node.id,
          customerName: resolvedName,
          customerEmail,
          currencyCode: selected.code,
          countryCode: selected.country_code,
          paymentMethod: useWallet ? "WALLET_BALANCE" : selectedMethod,
          paymentReference: paymentReference || undefined,
          paymentReceiptKey: receiptKey,
          receiptSha256,
          couponCode: couponCode || undefined,
          useWalletBalance: useWallet,
          serviceCredentials: {
            ...serviceCreds,
            ...(region ? { region } : {}),
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Error creando el pedido");
      }

      if (data.fulfillment?.message) {
        if (data.fulfillment.completed) {
          toast.success(`Orden ${data.orderNumber}: ${data.fulfillment.message}`);
        } else {
          toast.warning(`Orden ${data.orderNumber}: ${data.fulfillment.message}`);
        }
      } else {
        toast.success(`Orden ${data.orderNumber} registrada`);
      }
      router.push(`/orden/${data.orderNumber}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      {/* Columna 1: Datos del Servicio + Pago */}
      <div className="space-y-6 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <h2 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
          1. Datos del Servicio
        </h2>

        {!userId && (
          <label className="block space-y-1.5 text-sm">
            <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
              Correo Electrónico (para recibir tu orden) *
            </span>
            <input
              required
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
            />
          </label>
        )}

        {node.available_regions && node.available_regions.length > 0 && (
          <label className="block space-y-1.5 text-sm">
            <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
              Región
            </span>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
            >
              {node.available_regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
        )}

        {requiredFields.length > 0 && (
          <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              {requiredFields.map((field) => (
                <label key={field.name} className="space-y-1.5 text-sm">
                  <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
                    {field.label} {field.required !== false ? "*" : ""}
                  </span>
                  <input
                    required={field.required !== false}
                    type={
                      field.type ||
                      (field.inputMode === "email"
                        ? "email"
                        : field.inputMode === "password"
                          ? "password"
                          : "text")
                    }
                    inputMode={field.inputMode === "numbers" ? "numeric" : undefined}
                    placeholder={getInputHint(field.inputMode)}
                    value={serviceCreds[field.name] ?? ""}
                    onChange={(e) => {
                      const filtered = sanitizeByInputMode(e.target.value, field.inputMode);
                      setServiceCreds((prev) => ({ ...prev, [field.name]: filtered }));
                      if (playerCheck) setPlayerCheck(null);
                    }}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                </label>
              ))}
            </div>

            {supportsPlayerValidation && (
              <div className="flex flex-wrap items-center gap-3">
                <ActionButton
                  variant="highlight"
                  disabled={validatingPlayer}
                  onClick={handleValidatePlayerId}
                  className="text-xs"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>{validatingPlayer ? "Validando ID..." : "Validar ID de Jugador"}</span>
                </ActionButton>

                {playerCheck && (
                  <div
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-xs ${
                      playerCheck.valid
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                        : "border-red-500/50 bg-red-500/15 text-red-300"
                    }`}
                  >
                    {playerCheck.valid ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Jugador: <strong>{playerCheck.player_name ?? "Verificado"}</strong>
                          {playerCheck.region ? ` · ${playerCheck.region}` : ""}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {playerCheck.error ||
                            (playerCheck.status === "not_found"
                              ? "ID de jugador no encontrado"
                              : `Estado: ${playerCheck.status}`)}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Métodos de pago de la moneda activa */}
        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
          <h2 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
            2. Método de Pago ({selected.code})
          </h2>

          {userId && (
            <label
              className={`flex items-center justify-between gap-3 border p-3 ${
                walletBalanceUsd >= discountedUsd && discountedUsd > 0
                  ? "cursor-pointer border-[var(--accent-yellow)] bg-[var(--surface-base)]"
                  : "cursor-not-allowed border-[var(--border-hairline)] bg-[var(--surface-base)]/60 opacity-75"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  disabled={walletBalanceUsd < discountedUsd || discountedUsd <= 0}
                  checked={useWallet}
                  onChange={(e) => setUseWallet(e.target.checked)}
                />
                <Wallet className="h-4 w-4 shrink-0 text-[var(--accent-yellow)]" />
                <div className="text-sm">
                  <span className="block font-semibold text-[var(--ink-primary)]">
                    Pagar con mi Saldo de Cuenta
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[var(--accent-yellow)]">
                    Saldo disponible: {walletBalanceUsd.toFixed(2)} SC
                  </span>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[11px] font-bold uppercase text-[var(--accent-yellow)]">
                {walletBalanceUsd >= discountedUsd && discountedUsd > 0
                  ? "SIN COMPROBANTE"
                  : "SALDO INSUFICIENTE"}
              </span>
            </label>
          )}

          {!useWallet && (
            <div className="space-y-3">
              {filteredMethods.length > 0 ? (
                filteredMethods.map((method) => {
                  const details = (method.payment_details ?? {}) as Record<string, string>;
                  const isSelected = selectedMethod === method.name;
                  return (
                    <div
                      key={method.id}
                      onClick={() => setSelectedMethod(method.name)}
                      className={`cursor-pointer border p-4 ${
                        isSelected
                          ? "border-[var(--accent-primary)] bg-[var(--surface-base)]"
                          : "border-[var(--border-hairline)] bg-[var(--surface-base)]/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {method.name}
                        </span>
                        {method.is_auto_binance && (
                          <span className="bg-[var(--accent-yellow)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-yellow-ink)]">
                            BINANCE PAY
                          </span>
                        )}
                      </div>
                      {method.instructions && (
                        <p className="mt-1 text-xs text-[var(--ink-muted)]">{method.instructions}</p>
                      )}
                      {Object.keys(details).length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          {Object.entries(details).map(([k, v]) => (
                            <div
                              key={k}
                              className="flex items-center justify-between border border-[var(--border-hairline)] px-2.5 py-1.5 font-mono text-xs"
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
                                className="inline-flex items-center gap-1 text-[var(--accent-yellow)] hover:underline"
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
                })
              ) : (
                <p className="border border-dashed border-[var(--border-hairline)] p-3 font-mono text-xs text-[var(--ink-muted)]">
                  Aún no hay métodos configurados para {selected.code}. Configúralos en /admin/monedas-pagos.
                </p>
              )}

              <label className="block space-y-1.5 text-sm">
                <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Referencia / Transaction ID (Opcional)
                </span>
                <input
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Ej. últimos 6 dígitos o ID de Binance Pay"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                />
              </label>

              {/* Comprobante obligatorio */}
              <div className="space-y-1.5">
                <span className="block font-mono text-xs uppercase text-[var(--accent-pink)]">
                  Comprobante de Pago (Obligatorio) *
                </span>
                <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--accent-primary)] bg-[var(--surface-base)] px-4 py-5 text-sm text-[var(--ink-primary)] hover:border-[var(--accent-yellow)]">
                  <Upload className="h-4 w-4 text-[var(--accent-yellow)]" />
                  <span>
                    {receiptFile ? receiptFile.name : "Subir captura de pago (PNG, JPG, WEBP)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Columna 2: Resumen + Cupón soul- + Botón Comprar */}
      <aside className="flex h-fit flex-col gap-5 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <h3 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
          Resumen de Orden
        </h3>

        {node.uses_stock_storage && (
          <div className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs">
            <span className="text-[var(--ink-muted)]">Stock en bodega:</span>
            <span
              className={`font-bold tabular-nums ${
                outOfStock ? "text-[var(--accent-primary)]" : "text-[var(--accent-yellow)]"
              }`}
            >
              {stockCount ?? 0} disponibles
            </span>
          </div>
        )}

        <div className="space-y-2 border-y border-[var(--border-hairline)] py-4 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--ink-muted)]">Producto</span>
            <span className="font-semibold text-[var(--ink-primary)]">{node.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--ink-muted)]">Tasa aplicada ({selected.code})</span>
            <span className="font-mono tabular-nums text-[var(--ink-primary)]">
              {activeRate.toFixed(2)}
            </span>
          </div>
          {couponDiscount > 0 && (
            <div className="flex justify-between text-[var(--accent-pink)]">
              <span>Descuento cupón</span>
              <span className="font-mono tabular-nums">-{couponDiscount}%</span>
            </div>
          )}
          <div className="flex justify-between pt-2 text-base font-bold">
            <span>Total a Pagar</span>
            <span className="font-mono tabular-nums text-[var(--accent-yellow)]">
              {discountedLocalFixed !== null
                ? `${selected.symbol} ${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(discountedLocalFixed)}`
                : formatFromUsd(discountedUsd)}
            </span>
          </div>
        </div>

        {/* Cupón soul- */}
        <div className="space-y-2">
          <span className="flex items-center gap-1.5 font-mono text-xs uppercase text-[var(--ink-muted)]">
            <Tag className="h-3.5 w-3.5 text-[var(--accent-pink)]" />
            <span>Código de Cupón / Referido (soul-)</span>
          </span>
          <div className="flex gap-2">
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="soul-promo20"
              className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-pink)] focus:outline-none"
            />
            <ActionButton variant="hairline" className="px-3 py-2 text-xs" onClick={handleValidateCoupon}>
              Aplicar
            </ActionButton>
          </div>
        </div>

        <ActionButton
          type="submit"
          variant="tactile"
          disabled={submitting || outOfStock}
          className="w-full py-3 text-base"
        >
          {submitting
            ? "Procesando Orden..."
            : outOfStock
              ? "Sin Stock Disponible"
              : "Confirmar y Comprar"}
        </ActionButton>
      </aside>
    </form>
  );
}
