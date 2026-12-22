"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { CurrencyRow, P2PConfigRow } from "@/lib/data/store-bootstrap";

interface CurrencyContextValue {
  currencies: CurrencyRow[];
  selected: CurrencyRow;
  p2p: P2PConfigRow | null;
  selectCurrency: (code: string) => void;
  formatFromUsd: (usdAmount: number) => string;
  getActiveRate: (code?: string) => number;
}

const FALLBACK_CURRENCY: CurrencyRow = {
  id: "fallback-usdt",
  code: "USDT",
  name: "Tether USD",
  symbol: "USDT",
  country_name: "Global",
  country_code: "GL",
  flag_emoji: "🌐",
  exchange_rate_to_usd: 1,
  is_default: true,
  is_active: true,
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({
  currencies,
  p2p,
  children,
}: {
  currencies: CurrencyRow[];
  p2p: P2PConfigRow | null;
  children: React.ReactNode;
}) {
  const list = currencies.length > 0 ? currencies : [FALLBACK_CURRENCY];
  const defaultCurrency = list.find((c) => c.is_default) ?? list[0];
  const [selectedCode, setSelectedCode] = useState<string>(defaultCurrency.code);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("soul_currency_pref");
      if (saved && list.some((c) => c.code === saved)) {
        setSelectedCode(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [list]);

  const selected = useMemo(
    () => list.find((c) => c.code === selectedCode) ?? defaultCurrency,
    [list, selectedCode, defaultCurrency]
  );

  const selectCurrency = (code: string) => {
    setSelectedCode(code);
    try {
      window.localStorage.setItem("soul_currency_pref", code);
    } catch {
      // ignore
    }
  };

  const getActiveRate = (code = selected.code) => {
    const upper = code.toUpperCase();
    if (upper === "USDT" || upper === "USD") return 1;
    if (upper === "VES" && p2p?.tasa_ves) return Number(p2p.tasa_ves);
    if (upper === "MXN" && p2p?.tasa_mxn) return Number(p2p.tasa_mxn);
    const row = list.find((c) => c.code.toUpperCase() === upper);
    return row?.exchange_rate_to_usd ?? 1;
  };

  const formatFromUsd = (usdAmount: number) => {
    const rate = getActiveRate(selected.code);
    const total = Number((usdAmount * rate).toFixed(2));
    return `${selected.symbol} ${total.toLocaleString("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <CurrencyContext.Provider
      value={{
        currencies: list,
        selected,
        p2p,
        selectCurrency,
        formatFromUsd,
        getActiveRate,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error("useCurrency debe usarse dentro de CurrencyProvider");
  }
  return ctx;
}
