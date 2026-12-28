import type { Database } from "@/lib/types/database.types";

type CatalogNode = Database["public"]["Tables"]["catalog_nodes"]["Row"];
type TierRule = Database["public"]["Tables"]["tier_price_rules"]["Row"];
type P2PConfig = Database["public"]["Tables"]["p2p_price_config"]["Row"];
type CouponRow = Database["public"]["Tables"]["coupon_codes"]["Row"];

export type PricingRole = "CUSTOMER" | "RESELLER";
export type PricingGrade = "GRADE_4" | "GRADE_3" | "GRADE_2" | "GRADE_1" | "SPECIAL";

export interface PriceBreakdown {
  baseUsd: number;
  discountUsd: number;
  finalUsd: number;
  currencyCode: string;
  exchangeRate: number;
  finalLocalPrice: number;
  isFixedLocal?: boolean;
}

export function resolveUnitPriceUsd(params: {
  node: CatalogNode;
  role: PricingRole;
  grade: PricingGrade;
  tierRule?: TierRule | null;
}): number {
  const { node, role, grade, tierRule } = params;

  if (tierRule && tierRule.price_usd !== null && tierRule.price_usd !== undefined) {
    const parsed = Number(tierRule.price_usd);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  const tierMap = node.tier_prices_usd as Record<string, Record<string, number>> | null;
  const fromJson = tierMap?.[role]?.[grade];
  if (typeof fromJson === "number" && Number.isFinite(fromJson) && fromJson >= 0) {
    return fromJson;
  }

  if (role === "RESELLER" && typeof node.reseller_price === "number") {
    return Number(node.reseller_price);
  }

  return Number(node.price ?? 0);
}

export function resolveExchangeRate(currencyCode: string, p2p: P2PConfig, fallbackRate = 1): number {
  const code = currencyCode.toUpperCase();
  if (code === "USDT" || code === "USD") return 1;
  if (code === "VES") return Number(p2p.tasa_ves);
  if (code === "MXN") return Number(p2p.tasa_mxn);
  return fallbackRate > 0 ? fallbackRate : 1;
}

export function calculateAuthoritativePrice(params: {
  baseUsd: number;
  currencyCode: string;
  exchangeRate: number;
  coupon?: CouponRow | null;
  fixedLocalPrice?: number | null;
}): PriceBreakdown {
  const { baseUsd, currencyCode, exchangeRate, coupon, fixedLocalPrice } = params;
  const normalizedCode = currencyCode.toUpperCase();

  // Si existe precio fijo en moneda local (MXN / VES), respetar el monto local exacto sin fluctuar con P2P
  if (
    typeof fixedLocalPrice === "number" &&
    Number.isFinite(fixedLocalPrice) &&
    fixedLocalPrice >= 0 &&
    normalizedCode !== "USD" &&
    normalizedCode !== "USDT"
  ) {
    const discountPct =
      coupon && coupon.is_active && typeof coupon.discount_percent === "number"
        ? coupon.discount_percent
        : 0;
    const discountLocal = Number(((fixedLocalPrice * discountPct) / 100).toFixed(2));
    const finalLocalPrice = Math.max(0, Number((fixedLocalPrice - discountLocal).toFixed(2)));
    const safeRate = exchangeRate > 0 ? exchangeRate : 1;
    const equivBaseUsd = Number((fixedLocalPrice / safeRate).toFixed(4));
    const equivDiscountUsd = Number((discountLocal / safeRate).toFixed(4));
    const finalUsd = Math.max(0, Number((equivBaseUsd - equivDiscountUsd).toFixed(4)));

    return {
      baseUsd: equivBaseUsd,
      discountUsd: equivDiscountUsd,
      finalUsd,
      currencyCode: normalizedCode,
      exchangeRate: safeRate,
      finalLocalPrice,
      isFixedLocal: true,
    };
  }

  let discountUsd = 0;
  if (coupon && coupon.is_active && typeof coupon.discount_percent === "number") {
    discountUsd = Number(((baseUsd * coupon.discount_percent) / 100).toFixed(4));
  }

  const finalUsd = Math.max(0, Number((baseUsd - discountUsd).toFixed(4)));
  const finalLocalPrice = Number((finalUsd * exchangeRate).toFixed(2));

  return {
    baseUsd: Number(baseUsd.toFixed(4)),
    discountUsd,
    finalUsd,
    currencyCode: normalizedCode,
    exchangeRate,
    finalLocalPrice,
    isFixedLocal: false,
  };
}
