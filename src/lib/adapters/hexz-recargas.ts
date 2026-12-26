import crypto from "crypto";
import type {
  ProviderAdapter,
  ProviderFulfillmentRequest,
  ProviderFulfillmentResponse,
  ProviderSyncedProduct,
} from "@/lib/adapters/providers";

export const HEXZ_DEFAULT_BASE_URL = "https://hexzrecargas.com/api/v1";
const HEXZ_TIMEOUT_MS = 40_000;

export interface HexzTargetField {
  name: string;
  label: string;
  required?: boolean;
  pattern?: string;
}

export interface HexzCatalogItem {
  product_id: string;
  name: string;
  game_id: string;
  game_name: string;
  section: string;
  price: string;
  list_price?: string;
  store_price?: string;
  currency: string;
  requires_target?: boolean;
  delivery?: string;
  target_fields?: HexzTargetField[];
  min_quantity?: number;
  max_quantity?: number;
  accepts_gift_message?: boolean;
  in_stock?: boolean;
  status?: string;
  stock_by_region?: Record<string, number>;
}

export interface HexzApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    message_es?: string;
    request_id?: string;
    fields?: Record<string, unknown>;
  };
}

export class HexzApiError extends Error {
  status: number;
  code: string;
  requestId?: string;
  fields?: Record<string, unknown>;

  constructor(
    message: string,
    opts: { status: number; code: string; requestId?: string; fields?: Record<string, unknown> },
  ) {
    super(message);
    this.name = "HexzApiError";
    this.status = opts.status;
    this.code = opts.code;
    this.requestId = opts.requestId;
    this.fields = opts.fields;
  }
}

export function getHexzApiKey(): string {
  return (process.env.HEXZ_API_KEY || "").trim();
}

export function getHexzKeyMetadata(): {
  configured: boolean;
  environment: "live" | "test" | "unknown" | null;
  publicPrefix: string | null;
} {
  const key = getHexzApiKey();
  if (!key) {
    return { configured: false, environment: null, publicPrefix: null };
  }
  const match = key.match(/^(hxr_(live|test)_[^_]+)_(.+)$/);
  if (!match) {
    return { configured: true, environment: "unknown", publicPrefix: `${key.slice(0, 12)}…` };
  }
  return {
    configured: true,
    environment: match[2] as "live" | "test",
    publicPrefix: match[1],
  };
}

/**
 * Firma HMAC-SHA256 recomendada por Hexz Recargas API v1:
 * hex(HMAC-SHA256(secreto, timestamp \n nonce \n MÉTODO \n /api/v1/... \n sha256hex(cuerpo)))
 */
function buildAuthHeaders(method: string, fullUrl: string, rawBody: string): Record<string, string> {
  const key = getHexzApiKey();
  if (!key) {
    throw new HexzApiError("HEXZ_API_KEY no está configurada en el servidor.", {
      status: 500,
      code: "missing_api_key",
    });
  }

  const parsed = key.match(/^(hxr_(?:live|test)_[^_]+)_(.+)$/);
  if (!parsed) {
    return { Authorization: `Bearer ${key}` };
  }

  const [, publicId, secret] = parsed;
  const u = new URL(fullUrl);
  const pathWithQuery = `${u.pathname}${u.search}`;
  const ts = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomBytes(16).toString("hex");
  const bodySha = crypto.createHash("sha256").update(rawBody).digest("hex");
  const payload = [ts, nonce, method.toUpperCase(), pathWithQuery, bodySha].join("\n");
  const signature = crypto.createHmac("sha256", secret).update(payload).digest("hex");

  return {
    "X-Hexz-Key": publicId,
    "X-Hexz-Timestamp": ts,
    "X-Hexz-Nonce": nonce,
    "X-Hexz-Signature": signature,
  };
}

export async function hexzRequest<T>(
  method: "GET" | "POST",
  path: string,
  options?: {
    baseUrl?: string;
    body?: Record<string, unknown>;
    idempotencyKey?: string;
    skipAuth?: boolean;
  },
): Promise<T> {
  const base = (options?.baseUrl || HEXZ_DEFAULT_BASE_URL).replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = `${base}${normalizedPath}`;
  const rawBody = options?.body ? JSON.stringify(options.body) : "";

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options?.body ? { "Content-Type": "application/json" } : {}),
    ...(options?.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
    ...(!options?.skipAuth ? buildAuthHeaders(method, fullUrl, rawBody) : {}),
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HEXZ_TIMEOUT_MS);

  try {
    const res = await fetch(fullUrl, {
      method,
      headers,
      body: options?.body ? rawBody : undefined,
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json().catch(() => ({}))) as T & HexzApiErrorBody;
    if (!res.ok) {
      const errObj = data?.error;
      throw new HexzApiError(
        errObj?.message_es || errObj?.message || `Error HTTP ${res.status} en Hexz Recargas`,
        {
          status: res.status,
          code: errObj?.code || "http_error",
          requestId: errObj?.request_id || res.headers.get("x-request-id") || undefined,
          fields: errObj?.fields,
        },
      );
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getHexzHealth(baseUrl = HEXZ_DEFAULT_BASE_URL) {
  return hexzRequest<{ status: string }>("GET", "/health", { baseUrl, skipAuth: true });
}

export async function getHexzAccount(baseUrl = HEXZ_DEFAULT_BASE_URL) {
  return hexzRequest<Record<string, unknown>>("GET", "/account", { baseUrl });
}

export async function getHexzBalance(baseUrl = HEXZ_DEFAULT_BASE_URL) {
  return hexzRequest<{ available_balance: string; currency: string; request_id?: string }>(
    "GET",
    "/balance",
    { baseUrl },
  );
}

export async function validateHexzPlayer(
  payload: { product_id?: string; game?: string; player_id: string; zone?: string },
  baseUrl = HEXZ_DEFAULT_BASE_URL,
) {
  return hexzRequest<{
    status: string;
    valid?: boolean;
    player_id?: string;
    player_name?: string;
    region?: string;
    items_deliverable?: boolean;
    retry_after?: number;
  }>("POST", "/player/validate", { baseUrl, body: payload });
}

export function verifyHexzWebhookSignature(params: {
  rawBody: string;
  timestamp: string | null;
  signatureHeader: string | null;
  secret: string;
}): boolean {
  if (!params.timestamp || !params.signatureHeader || !params.secret) return false;
  const tsNum = Number(params.timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) {
    return false;
  }
  const received = params.signatureHeader.replace(/^sha256=/i, "").trim();
  const expected = crypto
    .createHmac("sha256", params.secret)
    .update(`${params.timestamp}.${params.rawBody}`)
    .digest("hex");

  if (received.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

function mapHexzFieldType(field: HexzTargetField): {
  name: string;
  label: string;
  type: string;
  inputMode?: "numbers" | "alphanumeric" | "text";
  required: boolean;
} {
  const isNumeric = Boolean(field.pattern && /\^\[0-9\]/.test(field.pattern));
  return {
    name: field.name,
    label: field.label,
    type: "text",
    inputMode: isNumeric ? "numbers" : "alphanumeric",
    required: field.required !== false,
  };
}

export class HexzRecargasProviderAdapter implements ProviderAdapter {
  code = "HEXZ_RECARGAS";

  async syncCatalog(baseUrl: string): Promise<ProviderSyncedProduct[]> {
    const res = await hexzRequest<{ items: HexzCatalogItem[] }>("GET", "/catalog", {
      baseUrl: baseUrl || HEXZ_DEFAULT_BASE_URL,
    });

    const items = Array.isArray(res.items) ? res.items : [];
    return items.map((item) => {
      const regions = item.stock_by_region
        ? Object.keys(item.stock_by_region)
        : [];
      const fields = Array.isArray(item.target_fields)
        ? item.target_fields.map(mapHexzFieldType)
        : [];

      const displayName =
        item.game_name && !item.name.toLowerCase().includes(item.game_name.toLowerCase())
          ? `${item.game_name} — ${item.name}`
          : item.name;

      return {
        externalProductId: item.product_id,
        name: displayName,
        providerCost: Number.parseFloat(item.price) || 0,
        requiredFields: fields,
        availableRegions: regions,
        gameId: item.game_id || null,
        gameName: item.game_name || null,
        section: item.section || null,
        inStock: item.in_stock !== false,
        providerStatus: item.status || (item.in_stock === false ? "out_of_stock" : "available"),
        listPrice: item.list_price ? Number.parseFloat(item.list_price) : null,
        storePrice: item.store_price ? Number.parseFloat(item.store_price) : null,
      };
    });
  }

  async fulfillOrder(
    baseUrl: string,
    req: ProviderFulfillmentRequest,
  ): Promise<ProviderFulfillmentResponse> {
    const creds = req.serviceCredentials ?? {};
    const targetPayload: Record<string, string> = {};

    for (const [k, v] of Object.entries(creds)) {
      if (v !== undefined && v !== null && String(v).trim() !== "" && k !== "region") {
        targetPayload[k] = String(v).trim();
      }
    }

    // Normalizar clave común si el campo del catálogo se llamó "id_de_jugador", "id_de_jugador_de_free_fire", "uid", etc.
    if (!targetPayload.player_id) {
      const matchedKey = Object.keys(targetPayload).find((k) => {
        const lower = k.toLowerCase();
        return (
          lower === "id" ||
          lower === "uid" ||
          lower.includes("player") ||
          lower.includes("jugador") ||
          lower.includes("cuenta")
        );
      });
      if (matchedKey) {
        targetPayload.player_id = targetPayload[matchedKey];
        if (matchedKey !== "player_id") {
          delete targetPayload[matchedKey];
        }
      }
    }

    if (!targetPayload.zone) {
      const zoneKey = Object.keys(targetPayload).find((k) => {
        const lower = k.toLowerCase();
        return lower.includes("zone") || lower.includes("zona") || lower.includes("server");
      });
      if (zoneKey && zoneKey !== "zone") {
        targetPayload.zone = targetPayload[zoneKey];
        delete targetPayload[zoneKey];
      }
    }

    try {
      const body: Record<string, unknown> = {
        product_id: req.externalSku,
        reference: req.orderNumber,
      };
      if (Object.keys(targetPayload).length > 0) {
        body.target_payload = targetPayload;
      }

      const data = await hexzRequest<{
        order: {
          id: string;
          status: string;
          player_name?: string;
          total_amount?: string;
        };
        balance?: { available_balance: string };
        request_id?: string;
      }>("POST", "/orders", {
        baseUrl: baseUrl || HEXZ_DEFAULT_BASE_URL,
        body,
        idempotencyKey: `soul-${req.orderNumber}`,
      });

      const status = data.order?.status || "processing";
      return {
        success: status === "completed" || status === "processing" || status === "confirmed",
        externalOrderId: data.order?.id,
        deliveredMessage:
          status === "completed"
            ? `Recarga completada por Hexz (${data.order.id}).`
            : `Orden enviada a Hexz (${data.order?.id}) en estado ${status}.`,
        rawLog: {
          adapter: this.code,
          hexzOrderId: data.order?.id,
          hexzStatus: status,
          playerName: data.order?.player_name,
          totalAmountUsd: data.order?.total_amount,
          remainingBalanceUsd: data.balance?.available_balance,
          requestId: data.request_id,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error enviando orden a Hexz Recargas";
      return {
        success: false,
        deliveredMessage: message,
        rawLog: {
          adapter: this.code,
          error: message,
          code: err instanceof HexzApiError ? err.code : "unknown",
          status: err instanceof HexzApiError ? err.status : 500,
          requestId: err instanceof HexzApiError ? err.requestId : undefined,
          timestamp: new Date().toISOString(),
        },
      };
    }
  }
}
