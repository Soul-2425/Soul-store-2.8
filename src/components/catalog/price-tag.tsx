"use client";

import { useCurrency } from "@/lib/context/currency-context";

export function PriceTag({
  priceUsd,
  fixedLocalPrices,
  currencyBaseUsdOverrides,
  className = "",
}: {
  priceUsd: number | null | undefined;
  fixedLocalPrices?: Record<string, number>;
  currencyBaseUsdOverrides?: Record<string, number>;
  className?: string;
}) {
  const { formatFromUsd, selected } = useCurrency();
  if (typeof priceUsd !== "number") return null;

  const code = selected.code.toUpperCase();
  const isBs = code === "VES" || code === "BS";
  const fixedLocal = fixedLocalPrices?.[code];

  if (typeof fixedLocal === "number" && Number.isFinite(fixedLocal)) {
    const formatted = new Intl.NumberFormat("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(fixedLocal);

    return (
      <span className={`font-mono font-bold tabular-nums ${className}`}>
        {selected.symbol} {formatted}
      </span>
    );
  }

  const effectiveUsd =
    typeof currencyBaseUsdOverrides?.[code] === "number" &&
    Number.isFinite(currencyBaseUsdOverrides[code])
      ? currencyBaseUsdOverrides[code]
      : priceUsd;

  return (
    <span className={`font-mono font-bold tabular-nums ${className}`}>
      {formatFromUsd(effectiveUsd)}
      {code !== "USDT" && !isBs && (
        <span className="ml-1.5 text-xs font-normal text-[var(--ink-muted)]">
          (${effectiveUsd.toFixed(2)} USD)
        </span>
      )}
    </span>
  );
}
