import { cacheProvider } from "@/lib/cache/provider";

export type BinanceVerifyErrorCode =
  | "INVALID_ID_FORMAT"
  | "NOT_FOUND_YET"
  | "INSUFFICIENT_AMOUNT"
  | "INVALID_CURRENCY"
  | "ALREADY_REDEEMED"
  | "OCR_UNREADABLE"
  | "LIVE_API_LOCKED"
  | "RELAY_UNAVAILABLE";

export interface BinancePayVerificationInput {
  transactionId: string;
  expectedAmountUsd: number;
  acceptedCurrency: string;
  toleranceCents: number;
  sandboxMode?: boolean;
}

export interface BinancePayVerificationResult {
  verified: boolean;
  code?: BinanceVerifyErrorCode;
  userMessage: string;
  detectedAmount?: number;
  detectedCurrency?: string;
  rawMetadata?: Record<string, unknown>;
}

export const BINANCE_FRIENDLY_MESSAGES: Record<BinanceVerifyErrorCode, string> = {
  OCR_UNREADABLE:
    "No pudimos leer los datos con claridad. Sube una captura más nítida o ingresa el Transaction ID a mano.",
  NOT_FOUND_YET:
    "Tu pago aún no figura en el sistema. Binance Pay suele demorar unos instantes. Reintentando en 10 segundos...",
  INSUFFICIENT_AMOUNT:
    "Monto insuficiente. Verifica el total esperado de tu orden o contacta con soporte.",
  INVALID_CURRENCY:
    "La divisa detectada no coincide con la divisa aceptada para Binance Pay.",
  ALREADY_REDEEMED:
    "Este identificador de transacción ya fue validado y utilizado previamente. Operación denegada.",
  INVALID_ID_FORMAT:
    "El Transaction ID ingresado no cumple con el formato estándar de Binance Pay.",
  LIVE_API_LOCKED:
    "La verificación automática en vivo de Binance Pay está en pausa hasta la autorización final del administrador.",
  RELAY_UNAVAILABLE:
    "El servicio de verificación de Binance Pay no respondió. Intenta nuevamente en unos segundos.",
};

const BINANCE_TX_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

export function isLiveBinancePayEnabled(): boolean {
  return process.env.ENABLE_LIVE_BINANCE_PAY === "true";
}

export function validateBinanceTxIdFormat(txId: string): boolean {
  return BINANCE_TX_REGEX.test(txId.trim());
}

export async function verifyBinancePayTransaction(
  input: BinancePayVerificationInput
): Promise<BinancePayVerificationResult> {
  const txId = input.transactionId.trim();

  if (!validateBinanceTxIdFormat(txId)) {
    return {
      verified: false,
      code: "INVALID_ID_FORMAT",
      userMessage: BINANCE_FRIENDLY_MESSAGES.INVALID_ID_FORMAT,
    };
  }

  // Modo Laboratorio / Sandbox (seguro antes de activar APIs reales)
  if (input.sandboxMode || !isLiveBinancePayEnabled()) {
    if (!input.sandboxMode) {
      return {
        verified: false,
        code: "LIVE_API_LOCKED",
        userMessage: BINANCE_FRIENDLY_MESSAGES.LIVE_API_LOCKED,
      };
    }

    if (txId.toUpperCase().startsWith("SIM-FAIL-AMOUNT")) {
      const detected = Math.max(0, Number((input.expectedAmountUsd - 1).toFixed(2)));
      return {
        verified: false,
        code: "INSUFFICIENT_AMOUNT",
        detectedAmount: detected,
        detectedCurrency: input.acceptedCurrency,
        userMessage: `Monto insuficiente. Tu orden exige ${input.expectedAmountUsd} ${input.acceptedCurrency} y se detectó ${detected} ${input.acceptedCurrency}. Contacta con soporte.`,
      };
    }

    if (txId.toUpperCase().startsWith("SIM-PENDING")) {
      return {
        verified: false,
        code: "NOT_FOUND_YET",
        userMessage: BINANCE_FRIENDLY_MESSAGES.NOT_FOUND_YET,
      };
    }

    return {
      verified: true,
      userMessage: "Transacción verificada en modo Sandbox.",
      detectedAmount: input.expectedAmountUsd,
      detectedCurrency: input.acceptedCurrency,
      rawMetadata: { mode: "SANDBOX", simulatedAt: new Date().toISOString() },
    };
  }

  // Modo Producción (solo activo cuando ENABLE_LIVE_BINANCE_PAY=true tras autorización)
  const relayUrl = process.env.BINANCE_RELAY_URL;
  const relaySecret = process.env.BINANCE_RELAY_SECRET;
  if (!relayUrl || !relaySecret) {
    return {
      verified: false,
      code: "RELAY_UNAVAILABLE",
      userMessage: BINANCE_FRIENDLY_MESSAGES.RELAY_UNAVAILABLE,
    };
  }

  const cacheKey = "binance_pay:recent_transactions";
  let transactions = await cacheProvider.get<Array<Record<string, unknown>>>(cacheKey);

  if (!transactions) {
    const res = await fetch(`${relayUrl.replace(/\/$/, "")}/v1/pay/transactions`, {
      method: "GET",
      headers: {
        "X-RELAY-SECRET": relaySecret,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        verified: false,
        code: "RELAY_UNAVAILABLE",
        userMessage: BINANCE_FRIENDLY_MESSAGES.RELAY_UNAVAILABLE,
      };
    }

    const payload = (await res.json()) as { data?: Array<Record<string, unknown>> };
    transactions = payload.data ?? [];
    await cacheProvider.set(cacheKey, transactions, 8);
  }

  const match = transactions.find(
    (item) =>
      String(item.transactionId ?? "") === txId || String(item.orderId ?? "") === txId
  );

  if (!match) {
    return {
      verified: false,
      code: "NOT_FOUND_YET",
      userMessage: BINANCE_FRIENDLY_MESSAGES.NOT_FOUND_YET,
    };
  }

  const amount = Number(match.amount ?? 0);
  const currency = String(match.currency ?? "").toUpperCase();

  if (amount <= 0) {
    return {
      verified: false,
      code: "NOT_FOUND_YET",
      userMessage: BINANCE_FRIENDLY_MESSAGES.NOT_FOUND_YET,
    };
  }

  if (currency !== input.acceptedCurrency.toUpperCase()) {
    return {
      verified: false,
      code: "INVALID_CURRENCY",
      detectedAmount: amount,
      detectedCurrency: currency,
      userMessage: BINANCE_FRIENDLY_MESSAGES.INVALID_CURRENCY,
    };
  }

  const minimumAllowed = input.expectedAmountUsd - input.toleranceCents;
  if (amount < minimumAllowed) {
    return {
      verified: false,
      code: "INSUFFICIENT_AMOUNT",
      detectedAmount: amount,
      detectedCurrency: currency,
      userMessage: `Monto insuficiente. Tu orden exige ${input.expectedAmountUsd} ${input.acceptedCurrency} y se detectó ${amount} ${currency}. Contacta con soporte.`,
    };
  }

  return {
    verified: true,
    userMessage: "Pago verificado exitosamente vía Binance Pay.",
    detectedAmount: amount,
    detectedCurrency: currency,
    rawMetadata: match,
  };
}
