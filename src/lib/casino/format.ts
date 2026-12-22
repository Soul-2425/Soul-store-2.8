/**
 * Helpers de formato y probabilidad para Soul Bits (1.00 SB = $1.00 USD, 0.01 SB = $0.01 USD)
 * Almacenamiento interno: INTEGER en centésimas (100 = 1.00 SB, 1 = 0.01 SB).
 */

export function centsToSb(cents: number | null | undefined): number {
  return Number(((cents ?? 0) / 100).toFixed(2));
}

export function sbToCents(sbDecimal: number): number {
  return Math.round(sbDecimal * 100);
}

export function formatSb(cents: number | null | undefined): string {
  return `${centsToSb(cents).toFixed(2)} SB`;
}

export function formatSbWithUsd(cents: number | null | undefined): string {
  const val = centsToSb(cents).toFixed(2);
  return `${val} SB (= $${val} USD)`;
}

export function formatSc(amountUsd: number | null | undefined): string {
  return `${Number(amountUsd ?? 0).toFixed(2)} SC`;
}

export interface WeightedPrizeLike {
  peso: number;
  valor_sb: number;
  activo: boolean;
}

export function computeProbabilityStats(
  prizes: WeightedPrizeLike[],
  costCents: number
): {
  totalWeight: number;
  expectedValueCents: number;
  rtpPercent: number;
  houseEdgePercent: number;
} {
  const active = prizes.filter((p) => p.activo && p.peso > 0);
  const totalWeight = active.reduce((sum, p) => sum + p.peso, 0);

  if (totalWeight <= 0) {
    return { totalWeight: 0, expectedValueCents: 0, rtpPercent: 0, houseEdgePercent: 100 };
  }

  const expectedValueCents = active.reduce(
    (sum, p) => sum + (p.peso / totalWeight) * (p.valor_sb ?? 0),
    0
  );

  const rtpPercent = costCents > 0 ? Number(((expectedValueCents / costCents) * 100).toFixed(1)) : 0;
  const houseEdgePercent = Number((100 - rtpPercent).toFixed(1));

  return {
    totalWeight,
    expectedValueCents: Number(expectedValueCents.toFixed(2)),
    rtpPercent,
    houseEdgePercent,
  };
}
