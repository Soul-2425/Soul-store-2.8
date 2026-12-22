export interface BinanceP2PFilterConfig {
  tradeType: "BUY" | "SELL";
  transAmount: string;
  payTypes: string[];
  publisherType: "merchant" | null;
  proMerchantAds: boolean;
  shieldMerchantAds: boolean;
  rows: number;
  marginPercent: number;
}

export interface BinanceP2PAllFilters {
  VES: BinanceP2PFilterConfig;
  MXN: BinanceP2PFilterConfig;
}

export interface BinanceP2POfferSummary {
  price: number;
  merchant: string;
  minAmount: number;
  maxAmount: number;
  surplusAmount: number;
  finishRate: number;
  ordersCount: number;
  payMethods: string[];
}

export interface BinanceP2PQueryResult {
  fiat: "VES" | "MXN";
  averagePrice: number;
  finalPriceWithMargin: number;
  minPrice: number;
  maxPrice: number;
  offersCount: number;
  offers: BinanceP2POfferSummary[];
}

export const DEFAULT_P2P_FILTERS: BinanceP2PAllFilters = {
  VES: {
    tradeType: "BUY",
    transAmount: "",
    payTypes: [],
    publisherType: null,
    proMerchantAds: false,
    shieldMerchantAds: false,
    rows: 10,
    marginPercent: 0,
  },
  MXN: {
    tradeType: "BUY",
    transAmount: "",
    payTypes: [],
    publisherType: null,
    proMerchantAds: false,
    shieldMerchantAds: false,
    rows: 10,
    marginPercent: 0,
  },
};

export const VES_PAY_TYPES = [
  { code: "PagoMovil", label: "Pago Móvil" },
  { code: "Banesco", label: "Banesco" },
  { code: "BancoDeVenezuela", label: "Banco de Venezuela" },
  { code: "Mercantil", label: "Mercantil" },
  { code: "Provincial", label: "BBVA Provincial" },
  { code: "BNC", label: "BNC" },
  { code: "BANK", label: "Transferencia Bancaria" },
  { code: "Zinli", label: "Zinli" },
] as const;

export const MXN_PAY_TYPES = [
  { code: "SPEI", label: "SPEI" },
  { code: "BBVAMexico", label: "BBVA México" },
  { code: "BANK", label: "Transferencia Bancaria" },
  { code: "OXXO", label: "OXXO" },
  { code: "Banamex", label: "Citibanamex" },
  { code: "Banorte", label: "Banorte" },
  { code: "MercadoPagoNew", label: "Mercado Pago" },
] as const;

export function normalizeP2PFilters(raw: unknown): BinanceP2PAllFilters {
  const obj = (raw ?? {}) as Partial<BinanceP2PAllFilters>;
  return {
    VES: { ...DEFAULT_P2P_FILTERS.VES, ...(obj.VES ?? {}) },
    MXN: { ...DEFAULT_P2P_FILTERS.MXN, ...(obj.MXN ?? {}) },
  };
}

interface RawBinanceAdvItem {
  adv?: {
    price?: string;
    minSingleTransAmount?: string;
    dynamicMaxSingleTransAmount?: string;
    surplusAmount?: string;
    tradeMethods?: Array<{ tradeMethodName?: string; identifier?: string }>;
  };
  advertiser?: {
    nickName?: string;
    monthFinishRate?: number;
    monthOrderCount?: number;
  };
}

export async function fetchBinanceP2POffers(
  fiat: "VES" | "MXN",
  filter: BinanceP2PFilterConfig
): Promise<BinanceP2PQueryResult> {
  const safeRows = Math.min(20, Math.max(1, Number(filter.rows) || 10));
  const body: Record<string, unknown> = {
    fiat,
    page: 1,
    rows: safeRows,
    tradeType: filter.tradeType === "SELL" ? "SELL" : "BUY",
    asset: "USDT",
    countries: [],
    proMerchantAds: Boolean(filter.proMerchantAds),
    shieldMerchantAds: Boolean(filter.shieldMerchantAds),
    publisherType: filter.publisherType === "merchant" ? "merchant" : null,
    payTypes: Array.isArray(filter.payTypes) ? filter.payTypes : [],
  };

  const parsedAmount = Number(String(filter.transAmount ?? "").trim());
  if (Number.isFinite(parsedAmount) && parsedAmount > 0) {
    body.transAmount = parsedAmount;
  }

  const res = await fetch("https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Binance P2P devolvió HTTP ${res.status} para ${fiat}`);
  }

  const json = (await res.json()) as { data?: RawBinanceAdvItem[] };
  const offers: BinanceP2POfferSummary[] = (json.data ?? [])
    .map((entry) => ({
      price: Number(entry.adv?.price ?? 0),
      merchant: entry.advertiser?.nickName ?? "Anunciante",
      minAmount: Number(entry.adv?.minSingleTransAmount ?? 0),
      maxAmount: Number(entry.adv?.dynamicMaxSingleTransAmount ?? 0),
      surplusAmount: Number(entry.adv?.surplusAmount ?? 0),
      finishRate: Number(((entry.advertiser?.monthFinishRate ?? 0) * 100).toFixed(1)),
      ordersCount: Number(entry.advertiser?.monthOrderCount ?? 0),
      payMethods: (entry.adv?.tradeMethods ?? [])
        .map((m) => m.tradeMethodName || m.identifier || "")
        .filter(Boolean),
    }))
    .filter((o) => Number.isFinite(o.price) && o.price > 0);

  if (offers.length === 0) {
    throw new Error(`Sin ofertas en Binance P2P para ${fiat} con los filtros seleccionados.`);
  }

  const prices = offers.map((o) => o.price);
  const avg = prices.reduce((acc, p) => acc + p, 0) / prices.length;
  const margin = Number(filter.marginPercent) || 0;
  const withMargin = avg * (1 + margin / 100);

  return {
    fiat,
    averagePrice: Number(avg.toFixed(4)),
    finalPriceWithMargin: Number(withMargin.toFixed(2)),
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    offersCount: offers.length,
    offers,
  };
}
