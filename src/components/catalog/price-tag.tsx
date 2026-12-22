"use client";

import { useCurrency } from "@/lib/context/currency-context";

export function PriceTag({
  priceUsd,
  className = "",
}: {
  priceUsd: number | null | undefined;
  className?: string;
}) {
  const { formatFromUsd, selected } = useCurrency();
  if (typeof priceUsd !== "number") return null;

  const isBs = selected.code.toUpperCase() === "VES" || selected.code.toUpperCase() === "BS";

  return (
    <span className={`font-mono font-bold tabular-nums ${className}`}>
      {formatFromUsd(priceUsd)}
      {selected.code !== "USDT" && !isBs && (
        <span className="ml-1.5 text-xs font-normal text-[var(--ink-muted)]">
          (${priceUsd.toFixed(2)} USD)
        </span>
      )}
    </span>
  );
}
