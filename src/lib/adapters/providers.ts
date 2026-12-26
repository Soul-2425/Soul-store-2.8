import { HexzRecargasProviderAdapter } from "@/lib/adapters/hexz-recargas";

export interface ProviderFulfillmentRequest {
  orderNumber: string;
  externalSku: string;
  serviceCredentials: Record<string, unknown>;
  region?: string;
}

export interface ProviderFulfillmentResponse {
  success: boolean;
  externalOrderId?: string;
  deliveredMessage: string;
  rawLog: Record<string, unknown>;
}

export interface ProviderSyncedProduct {
  externalProductId: string;
  name: string;
  providerCost: number;
  requiredFields: Array<{ name: string; label: string; type: string; required: boolean }>;
  availableRegions: string[];
  gameId?: string | null;
  gameName?: string | null;
  section?: string | null;
  inStock?: boolean;
  providerStatus?: string | null;
  listPrice?: number | null;
  storePrice?: number | null;
}

export interface ProviderAdapter {
  code: string;
  syncCatalog(baseUrl: string): Promise<ProviderSyncedProduct[]>;
  fulfillOrder(
    baseUrl: string,
    req: ProviderFulfillmentRequest
  ): Promise<ProviderFulfillmentResponse>;
}

export function isLiveProviderApisEnabled(): boolean {
  return process.env.ENABLE_LIVE_PROVIDER_APIS === "true";
}

class MockSandboxProviderAdapter implements ProviderAdapter {
  code = "MOCK_SANDBOX";

  async syncCatalog(_baseUrl: string): Promise<ProviderSyncedProduct[]> {
    return [
      {
        externalProductId: "MOCK-FF-100",
        name: "Free Fire 100 + 10 Diamantes (Sandbox)",
        providerCost: 0.85,
        requiredFields: [
          { name: "player_id", label: "ID de Jugador", type: "text", required: true },
        ],
        availableRegions: ["LATAM", "GLOBAL"],
      },
      {
        externalProductId: "MOCK-VAL-475",
        name: "Valorant 475 VP (Sandbox)",
        providerCost: 4.1,
        requiredFields: [
          { name: "riot_id", label: "Riot ID#TAG", type: "text", required: true },
        ],
        availableRegions: ["LATAM", "NA", "BR"],
      },
    ];
  }

  async fulfillOrder(
    _baseUrl: string,
    req: ProviderFulfillmentRequest
  ): Promise<ProviderFulfillmentResponse> {
    return {
      success: true,
      externalOrderId: `SANDBOX-${req.orderNumber}`,
      deliveredMessage: `Entrega simulada completada para SKU ${req.externalSku} (APIs reales bloqueadas hasta autorización final).`,
      rawLog: {
        adapter: this.code,
        liveApisEnabled: isLiveProviderApisEnabled(),
        sku: req.externalSku,
        timestamp: new Date().toISOString(),
      },
    };
  }
}

const adapters = new Map<string, ProviderAdapter>([
  ["MOCK_SANDBOX", new MockSandboxProviderAdapter()],
  ["HEXZ_RECARGAS", new HexzRecargasProviderAdapter()],
]);

export function getProviderAdapter(adapterCode?: string | null): ProviderAdapter {
  if (!isLiveProviderApisEnabled()) {
    return adapters.get("MOCK_SANDBOX")!;
  }
  return adapters.get(adapterCode ?? "MOCK_SANDBOX") ?? adapters.get("MOCK_SANDBOX")!;
}
