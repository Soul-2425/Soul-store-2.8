"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  CheckCircle2,
  Copy,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  UserCheck,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { CatalogLocationPicker } from "@/components/admin/catalog-location-picker";
import type { Database } from "@/lib/types/database.types";

type ProviderRow = Database["public"]["Tables"]["api_providers"]["Row"];
type ProviderProdRow = Database["public"]["Tables"]["provider_products"]["Row"];
type CatalogNodeRow = Database["public"]["Tables"]["catalog_nodes"]["Row"];

interface HexzStatusResponse {
  connected: boolean;
  liveEnabled: boolean;
  keyMeta?: {
    configured: boolean;
    environment: "live" | "test" | "unknown" | null;
    publicPrefix: string | null;
  };
  health?: { status?: string };
  balance?: { available_balance?: string; currency?: string };
  account?: Record<string, unknown> | null;
  error?: string;
  code?: string;
}

const SECTION_LABELS: Record<string, string> = {
  diamonds: "Diamantes",
  limited_offers: "Ofertas Limitadas",
  items: "Ítems / Pases / Cajas",
  cards: "Tarjetas / Membresías",
  games: "Juegos",
  gift_cards: "Gift Cards",
  likes: "Likes",
  craftland: "Craftland",
};

function getStatusBadge(status: string | null | undefined, inStock: boolean) {
  if (status === "queue") {
    return { label: "En cola", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
  }
  if (!inStock || status === "out_of_stock") {
    return { label: "Agotado", cls: "bg-red-500/15 text-red-300 border-red-500/30" };
  }
  if (status === "unavailable") {
    return { label: "No disponible", cls: "bg-white/10 text-neutral-400 border-white/15" };
  }
  return { label: "En stock", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
}

function extractHexzAccountDisplay(account: Record<string, unknown> | null | undefined) {
  if (!account) return { name: null as string | null, levelText: null as string | null };
  const nested = (account.account as Record<string, unknown> | undefined) ?? account;
  const name =
    (typeof nested.name === "string" && nested.name) ||
    (typeof nested.business_name === "string" && nested.business_name) ||
    (typeof nested.email === "string" && nested.email) ||
    null;
  const levelObj = (nested.level ?? account.level) as
    | { name?: string; id?: string; discount_percent?: number }
    | undefined;
  const levelText = levelObj?.name
    ? `${levelObj.name}${typeof levelObj.discount_percent === "number" ? ` (${levelObj.discount_percent}% desc.)` : ""}`
    : null;
  return { name, levelText };
}

export default function AdminApisPage() {
  const [providers, setProviders] = useState<ProviderRow[]>([]);
  const [products, setProducts] = useState<ProviderProdRow[]>([]);
  const [catalogNodes, setCatalogNodes] = useState<CatalogNodeRow[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://hexzrecargas.com/api/v1");
  const [adapterCode, setAdapterCode] = useState<"HEXZ_RECARGAS" | "MOCK_SANDBOX">("HEXZ_RECARGAS");

  const [hexzStatus, setHexzStatus] = useState<HexzStatusResponse | null>(null);
  const [checkingHexz, setCheckingHexz] = useState(false);
  const [syncingProviderId, setSyncingProviderId] = useState<string | null>(null);
  const [approvingIds, setApprovingIds] = useState<Set<string>>(() => new Set());

  // Filtros oficiales del catálogo del proveedor (game, section, in_stock, q) + aprobación
  const [searchTerm, setSearchTerm] = useState("");
  const [gameFilter, setGameFilter] = useState<string>("all");
  const [sectionFilter, setSectionFilter] = useState<string>("all");
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);
  const [approvalFilter, setApprovalFilter] = useState<"all" | "pending" | "approved">("pending");
  const [targetParentId, setTargetParentId] = useState<string>("");

  // Probador rápido de ID de jugador en Hexz
  const [testGame, setTestGame] = useState("ff");
  const [testPlayerId, setTestPlayerId] = useState("");
  const [testZone, setTestZone] = useState("");
  const [validatingPlayer, setValidatingPlayer] = useState(false);
  const [playerValidationResult, setPlayerValidationResult] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [{ data: p }, { data: pp }, { data: cats }] = await Promise.all([
      supabase.from("api_providers").select("*").order("created_at", { ascending: false }),
      supabase.from("provider_products").select("*").order("name", { ascending: true }).limit(500),
      supabase
        .from("catalog_nodes")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);
    if (p) setProviders(p);
    if (pp) setProducts(pp);
    if (cats) setCatalogNodes(cats);
  }, []);

  const checkHexzConnection = useCallback(async (silent = false) => {
    setCheckingHexz(true);
    try {
      const res = await fetch("/api/admin/providers/hexz/status", { cache: "no-store" });
      const data = (await res.json()) as HexzStatusResponse;
      setHexzStatus(data);
      if (!silent) {
        if (data.connected) {
          toast.success(
            `Hexz conectado · Saldo: $${data.balance?.available_balance ?? "0.00"} USD`,
          );
        } else {
          toast.error(data.error ?? "No se pudo conectar con Hexz Recargas");
        }
      }
    } catch {
      if (!silent) toast.error("Error de red consultando Hexz Recargas");
    } finally {
      setCheckingHexz(false);
    }
  }, []);

  useEffect(() => {
    load();
    checkHexzConnection(true);
  }, [load, checkHexzConnection]);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) ?? null,
    [providers, selectedProviderId],
  );

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.from("api_providers").insert({
      name,
      base_url: baseUrl,
      api_key_secret_ref:
        adapterCode === "HEXZ_RECARGAS" ? "env:HEXZ_API_KEY" : "PENDING_PHASE_FINAL",
      adapter_code: adapterCode,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setName("");
    setShowAddForm(false);
    toast.success("Proveedor registrado");
    load();
  };

  const handleSync = async (providerId: string) => {
    setSyncingProviderId(providerId);
    try {
      const res = await fetch("/api/admin/providers/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Error sincronizando catálogo");
        return;
      }
      toast.success(
        `${data.syncedCount} productos sincronizados (${data.liveMode ? "Modo Producción" : "Modo Sandbox"})`,
      );
      load();
    } catch {
      toast.error("Error de red sincronizando catálogo");
    } finally {
      setSyncingProviderId(null);
    }
  };

  const handleValidatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPlayerId.trim()) return;
    setValidatingPlayer(true);
    setPlayerValidationResult(null);
    try {
      const res = await fetch("/api/admin/providers/hexz/validate-player", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: testGame,
          player_id: testPlayerId.trim(),
          zone: testZone.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Error validando jugador");
        return;
      }
      setPlayerValidationResult(data.result);
      if (data.result?.valid) {
        toast.success(`Jugador encontrado: ${data.result.player_name ?? testPlayerId}`);
      } else {
        toast.warning(`Estado: ${data.result?.status ?? "desconocido"}`);
      }
    } catch {
      toast.error("Error consultando validación de jugador");
    } finally {
      setValidatingPlayer(false);
    }
  };

  const approveToCatalog = async (prod: ProviderProdRow) => {
    if (prod.is_approved_to_catalog || approvingIds.has(prod.id)) {
      return;
    }

    if (!targetParentId) {
      toast.error(
        "Selecciona o crea primero la Categoría (y subniveles opcionales) donde irá este producto."
      );
      return;
    }

    setApprovingIds((prev) => new Set(prev).add(prod.id));
    try {
      const supabase = createClient();

      // Anti-duplicados: verificar si este SKU del proveedor ya existe en catalog_nodes
      const { data: existingNode } = await supabase
        .from("catalog_nodes")
        .select("id")
        .eq("provider_id", prod.provider_id)
        .eq("external_provider_sku", prod.external_product_id)
        .maybeSingle();

      if (existingNode) {
        await supabase
          .from("catalog_nodes")
          .update({ parent_id: targetParentId })
          .eq("id", existingNode.id);

        await supabase
          .from("provider_products")
          .update({ is_approved_to_catalog: true, linked_catalog_node_id: existingNode.id })
          .eq("id", prod.id);

        setProducts((prev) =>
          prev.map((p) =>
            p.id === prod.id
              ? { ...p, is_approved_to_catalog: true, linked_catalog_node_id: existingNode.id }
              : p
          )
        );
        await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});
        toast.info(`"${prod.name}" ya existía en el catálogo; se movió a la ubicación seleccionada.`);
        return;
      }

      const providerPrice = Number(prod.provider_cost);
      const slug = `${prod.name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48)}-${Date.now().toString().slice(-4)}`;

      const { data: node, error } = await supabase
        .from("catalog_nodes")
        .insert({
          parent_id: targetParentId,
          name: prod.name,
          slug,
          level_type: "INFO_FINAL",
          catalog_source: "API",
          is_direct_to_info: true,
          price: providerPrice,
          required_fields: prod.required_fields,
          available_regions: prod.available_regions,
          is_auto_fulfillment: true,
          provider_id: prod.provider_id,
          external_provider_sku: prod.external_product_id,
          is_tested_in_sandbox: false,
        })
        .select("id")
        .single();

      if (error || !node) {
        toast.error(error?.message ?? "No se pudo aprobar");
        return;
      }

      await supabase
        .from("catalog_nodes")
        .update({ is_direct_to_info: false })
        .eq("id", targetParentId)
        .eq("is_direct_to_info", true);

      await supabase
        .from("provider_products")
        .update({ is_approved_to_catalog: true, linked_catalog_node_id: node.id })
        .eq("id", prod.id);

      setProducts((prev) =>
        prev.map((p) =>
          p.id === prod.id
            ? { ...p, is_approved_to_catalog: true, linked_catalog_node_id: node.id }
            : p
        )
      );

      await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});
      toast.success(`"${prod.name}" aprobado y ubicado en el catálogo.`);
    } finally {
      setApprovingIds((prev) => {
        const next = new Set(prev);
        next.delete(prod.id);
        return next;
      });
    }
  };

  const providerProducts = useMemo(() => {
    if (!selectedProviderId) return [];
    return products.filter((p) => p.provider_id === selectedProviderId);
  }, [products, selectedProviderId]);

  const availableGames = useMemo(() => {
    const map = new Map<string, { id: string; label: string; count: number }>();
    for (const p of providerProducts) {
      const id = p.game_id || "otros";
      const label = p.game_name || (p.game_id ? p.game_id.toUpperCase() : "Sin clasificar (re-sincroniza)");
      const prev = map.get(id);
      if (prev) prev.count += 1;
      else map.set(id, { id, label, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [providerProducts]);

  const availableSections = useMemo(() => {
    const map = new Map<string, { id: string; label: string; count: number }>();
    for (const p of providerProducts) {
      if (!p.section) continue;
      const id = p.section;
      const label = SECTION_LABELS[id] ?? id;
      const prev = map.get(id);
      if (prev) prev.count += 1;
      else map.set(id, { id, label, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [providerProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return providerProducts.filter((p) => {
      if (approvalFilter === "pending" && p.is_approved_to_catalog) return false;
      if (approvalFilter === "approved" && !p.is_approved_to_catalog) return false;
      if (gameFilter !== "all" && (p.game_id || "otros") !== gameFilter) return false;
      if (sectionFilter !== "all" && (p.section || "") !== sectionFilter) return false;
      if (onlyInStock && !p.in_stock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.external_product_id.toLowerCase().includes(q) ||
        (p.game_name ?? "").toLowerCase().includes(q) ||
        (p.section ?? "").toLowerCase().includes(q)
      );
    });
  }, [providerProducts, searchTerm, approvalFilter, gameFilter, sectionFilter, onlyInStock]);

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    gameFilter !== "all" ||
    sectionFilter !== "all" ||
    onlyInStock;

  const accountInfo = extractHexzAccountDisplay(hexzStatus?.account);
  const webhookPath = "/api/webhooks/hexz";

  // VISTA 1: Lista limpia de proveedores configurados
  if (!selectedProvider) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h1 className="font-[var(--font-display)] text-3xl font-bold">Centro de APIs</h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Selecciona un proveedor para ver su saldo, probar conexión, sincronizar su catálogo y
              aprobar productos.
            </p>
          </div>
          <ActionButton
            variant="tactile"
            className="text-xs"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Plus className="h-4 w-4" />
            <span>{showAddForm ? "Cerrar formulario" : "Nuevo Proveedor"}</span>
          </ActionButton>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddProvider}
            className="flex flex-wrap gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
          >
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre del proveedor (ej. Proveedor 2)"
              className="min-w-[200px] flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
            />
            <input
              required
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="URL Base"
              className="min-w-[220px] flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
            />
            <select
              value={adapterCode}
              onChange={(e) =>
                setAdapterCode(e.target.value as "HEXZ_RECARGAS" | "MOCK_SANDBOX")
              }
              className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
            >
              <option value="HEXZ_RECARGAS">HEXZ_RECARGAS</option>
              <option value="MOCK_SANDBOX">MOCK_SANDBOX</option>
            </select>
            <ActionButton type="submit" variant="highlight">
              Guardar Proveedor
            </ActionButton>
          </form>
        )}

        {providers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[var(--surface-elevated)] p-10 text-center">
            <Server className="mx-auto mb-3 h-8 w-8 text-[var(--accent-yellow)]" />
            <p className="font-[var(--font-display)] text-lg font-bold text-white">
              No hay proveedores registrados
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Usa el botón &ldquo;Nuevo Proveedor&rdquo; para conectar tu primera API.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {providers.map((p) => {
              const isHexz = p.adapter_code === "HEXZ_RECARGAS";
              const count = products.filter((prod) => prod.provider_id === p.id).length;
              const approvedCount = products.filter(
                (prod) => prod.provider_id === p.id && prod.is_approved_to_catalog,
              ).length;

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProviderId(p.id)}
                  className="group flex cursor-pointer flex-col justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 text-left transition-[border-color,transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-[var(--accent-yellow)]/70 hover:shadow-[0_10px_30px_rgba(0,0,0,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] active:translate-y-[1px]"
                >
                  <div className="flex w-full items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-yellow)]/40 bg-[var(--accent-yellow)]/10 text-[var(--accent-yellow)]">
                        {isHexz ? (
                          <ShieldCheck className="h-5 w-5" />
                        ) : (
                          <Server className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-[var(--font-display)] text-xl font-bold text-white group-hover:text-[var(--accent-yellow)]">
                            {p.name}
                          </h2>
                          {isHexz && hexzStatus?.connected ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />
                              LIVE
                            </span>
                          ) : (
                            <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-[var(--ink-muted)]">
                              {p.adapter_code}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-[var(--ink-muted)]">
                          {p.base_url}
                        </p>
                      </div>
                    </div>

                    <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ink-muted)] transition-transform duration-150 group-hover:translate-x-1 group-hover:text-[var(--accent-yellow)]" />
                  </div>

                  <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 font-mono text-xs tabular-nums">
                    <div className="flex items-center gap-4">
                      {isHexz && hexzStatus?.balance?.available_balance && (
                        <span className="text-[var(--accent-yellow)]">
                          Saldo: <strong>${hexzStatus.balance.available_balance} USD</strong>
                        </span>
                      )}
                      <span className="text-[var(--ink-muted)]">
                        Catálogo: <strong className="text-white">{count}</strong> ({approvedCount}{" "}
                        aprobados)
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--accent-yellow)]">
                      Abrir opciones →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // VISTA 2: Opciones completas del proveedor seleccionado
  const isHexz = selectedProvider.adapter_code === "HEXZ_RECARGAS";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setSelectedProviderId(null);
              setSearchTerm("");
              setGameFilter("all");
              setSectionFilter("all");
              setOnlyInStock(false);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs uppercase text-[var(--ink-muted)] hover:text-[var(--accent-yellow)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver a Proveedores</span>
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-[var(--font-display)] text-3xl font-bold text-white">
              {selectedProvider.name}
            </h1>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-[var(--accent-yellow)]">
              {selectedProvider.adapter_code}
            </span>
          </div>
        </div>

        <ActionButton
          variant="highlight"
          disabled={syncingProviderId === selectedProvider.id}
          className="text-xs"
          onClick={() => handleSync(selectedProvider.id)}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${syncingProviderId === selectedProvider.id ? "animate-spin" : ""}`}
          />
          <span>
            {syncingProviderId === selectedProvider.id
              ? "Sincronizando..."
              : "Sincronizar Catálogo"}
          </span>
        </ActionButton>
      </div>

      {/* Panel de Estado y Herramientas de Hexz Recargas */}
      {isHexz && (
        <section className="space-y-4 rounded-2xl border border-[var(--accent-yellow)]/45 bg-[var(--surface-elevated)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent-yellow)]/40 bg-[var(--accent-yellow)]/10 text-[var(--accent-yellow)]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-[var(--font-display)] text-xl font-bold text-white">
                    Estado de Conexión API v1
                  </h2>
                  {hexzStatus?.connected ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      CONECTADA ({hexzStatus.keyMeta?.environment?.toUpperCase() ?? "LIVE"})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-red-400">
                      <XCircle className="h-3.5 w-3.5" />
                      SIN CONEXIÓN
                    </span>
                  )}
                </div>
                <p className="font-mono text-xs text-[var(--ink-muted)]">
                  {selectedProvider.base_url} · Auth firmada HMAC-SHA256 (env: HEXZ_API_KEY
                  {hexzStatus?.keyMeta?.publicPrefix
                    ? ` · ${hexzStatus.keyMeta.publicPrefix}`
                    : ""}
                  )
                </p>
              </div>
            </div>

            <ActionButton
              variant="hairline"
              disabled={checkingHexz}
              onClick={() => checkHexzConnection(false)}
              className="text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingHexz ? "animate-spin" : ""}`} />
              <span>{checkingHexz ? "Consultando..." : "Probar Conexión / Ver Saldo"}</span>
            </ActionButton>
          </div>

          {hexzStatus?.error && !hexzStatus.connected && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 font-mono text-xs text-red-300">
              {hexzStatus.error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                <Wallet className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
                Saldo Disponible Hexz
              </span>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--accent-yellow)]">
                ${hexzStatus?.balance?.available_balance ?? "0.00"}{" "}
                <span className="text-xs font-normal text-[var(--ink-muted)]">USD</span>
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3.5">
              <span className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Cuenta / Nivel Revendedor
              </span>
              <p className="mt-1 text-sm font-bold text-white">
                {accountInfo.name ?? (hexzStatus?.connected ? "Cuenta Activa" : "—")}
              </p>
              <p className="font-mono text-xs text-[var(--ink-muted)]">
                {accountInfo.levelText ??
                  (hexzStatus?.connected ? "Permiso balance:read activo" : "Pulsa Probar Conexión")}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3.5">
              <span className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Endpoint Webhook para Panel Hexz
              </span>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs text-white">{webhookPath}</code>
                <button
                  type="button"
                  onClick={async () => {
                    const full = `${window.location.origin}${webhookPath}`;
                    await navigator.clipboard.writeText(full);
                    toast.success("URL de webhook copiada");
                  }}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-2 py-1 font-mono text-[10px] text-[var(--accent-yellow)] hover:border-[var(--accent-yellow)]"
                >
                  <Copy className="h-3 w-3" />
                  <span>Copiar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Probador rápido de ID de jugador */}
          <form
            onSubmit={handleValidatePlayer}
            className="flex flex-wrap items-end gap-2.5 border-t border-[var(--border-hairline)] pt-4"
          >
            <label className="space-y-1 text-xs">
              <span className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Juego
              </span>
              <select
                value={testGame}
                onChange={(e) => setTestGame(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
              >
                <option value="ff">Free Fire (ff)</option>
                <option value="mlbb">Mobile Legends (mlbb)</option>
                <option value="bs">Blood Strike (bs)</option>
                <option value="codm">COD Mobile (codm)</option>
              </select>
            </label>
            <label className="min-w-[180px] flex-1 space-y-1 text-xs">
              <span className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                ID de Jugador (Prueba /player/validate)
              </span>
              <input
                value={testPlayerId}
                onChange={(e) => setTestPlayerId(e.target.value)}
                placeholder="Ej. 123456789"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
              />
            </label>
            <label className="w-28 space-y-1 text-xs">
              <span className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Zona (Opcional)
              </span>
              <input
                value={testZone}
                onChange={(e) => setTestZone(e.target.value)}
                placeholder="Ej. 1234"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
              />
            </label>
            <ActionButton
              type="submit"
              variant="hairline"
              disabled={validatingPlayer}
              className="text-xs"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>{validatingPlayer ? "Validando..." : "Validar ID"}</span>
            </ActionButton>
          </form>

          {playerValidationResult && (
            <div className="rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-xs text-neutral-200">
              Estado: <strong>{String(playerValidationResult.status ?? "—")}</strong>
              {playerValidationResult.player_name ? (
                <>
                  {" "}
                  · Jugador:{" "}
                  <strong className="text-[var(--accent-yellow)]">
                    {String(playerValidationResult.player_name)}
                  </strong>
                </>
              ) : null}
              {playerValidationResult.region ? (
                <>
                  {" "}
                  · Región: <strong>{String(playerValidationResult.region)}</strong>
                </>
              ) : null}
            </div>
          )}
        </section>
      )}

      {/* Productos Sincronizados de este Proveedor */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
        <div className="space-y-3">
          <div>
            <h2 className="font-[var(--font-display)] text-xl font-bold">
              Catálogo de {selectedProvider.name} ({filteredProducts.length} /{" "}
              {providerProducts.length})
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Elige o crea la Categoría, Subcategoría, Producto o Subproducto destino y aprueba los
              productos; luego puedes ajustar el precio al cliente en Catálogo.
            </p>
          </div>

          <CatalogLocationPicker
            nodes={catalogNodes}
            value={targetParentId}
            onChange={setTargetParentId}
            onNodeCreated={(created) => setCatalogNodes((prev) => [...prev, created])}
            onNodeRenamed={(updated) =>
              setCatalogNodes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)))
            }
            allowRoot={false}
            defaultSource="API"
            itemLabel="Producto API a aprobar"
          />
        </div>

        {/* Filtros oficiales del catálogo: game, section, in_stock, q y botón Filtrar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (providerProducts.length > 0 && availableSections.length === 0) {
              void handleSync(selectedProvider.id);
              return;
            }
            toast.success(
              `Mostrando ${filteredProducts.length} de ${providerProducts.length} productos`,
            );
          }}
          className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_auto_auto]"
        >
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar texto o SKU (q)..."
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] py-2 pl-9 pr-3 text-xs"
            />
          </div>

          <select
            aria-label="Filtrar por juego"
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
          >
            <option value="all">Todos los juegos ({providerProducts.length})</option>
            {availableGames.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label} ({g.count})
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por sección"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
          >
            <option value="all">Todas las secciones</option>
            {availableSections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label} ({s.count})
              </option>
            ))}
          </select>

          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs">
            <span className="whitespace-nowrap text-[var(--ink-primary)]">Solo en stock</span>
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(e) => setOnlyInStock(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-yellow)]"
            />
          </label>

          <ActionButton type="submit" variant="highlight" className="text-xs">
            <Filter className="h-3.5 w-3.5" />
            <span>Filtrar</span>
          </ActionButton>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "pending", label: "Pendientes" },
                { id: "approved", label: "Aprobados" },
                { id: "all", label: "Todos" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setApprovalFilter(f.id)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 font-mono text-xs font-semibold ${
                  approvalFilter === f.id
                    ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/15 text-[var(--accent-yellow)]"
                    : "border-white/10 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setGameFilter("all");
                setSectionFilter("all");
                setOnlyInStock(false);
              }}
              className="cursor-pointer font-mono text-xs text-[var(--accent-yellow)] hover:underline"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {providerProducts.length > 0 && availableSections.length === 0 && (
          <div className="rounded-xl border border-[var(--accent-yellow)]/35 bg-[var(--accent-yellow)]/10 px-3.5 py-2.5 font-mono text-xs text-[var(--accent-yellow)]">
            Pulsa <strong>&ldquo;Sincronizar Catálogo&rdquo;</strong> arriba una vez más para
            cargar el juego, la sección y el stock de los {providerProducts.length} productos.
          </div>
        )}

        {filteredProducts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-6 text-center font-mono text-xs text-[var(--ink-muted)]">
            {providerProducts.length === 0
              ? 'Aún no hay productos sincronizados. Pulsa "Sincronizar Catálogo" arriba.'
              : "No hay productos que coincidan con los filtros actuales."}
          </p>
        ) : (
          <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
            {filteredProducts.map((prod) => {
              const statusBadge = getStatusBadge(prod.provider_status, prod.in_stock);
              return (
                <div
                  key={prod.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[var(--ink-primary)]">{prod.name}</p>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                      {prod.section && (
                        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-[var(--ink-muted)]">
                          {SECTION_LABELS[prod.section] ?? prod.section}
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[var(--ink-muted)] tabular-nums">
                      SKU: {prod.external_product_id} · Precio proveedor:{" "}
                      <strong className="text-[var(--accent-yellow)]">
                        ${Number(prod.provider_cost).toFixed(2)} USD
                      </strong>
                    </p>
                  </div>
                  <ActionButton
                    variant={prod.is_approved_to_catalog ? "hairline" : "tactile"}
                    disabled={prod.is_approved_to_catalog || approvingIds.has(prod.id)}
                    className="text-xs"
                    onClick={() => approveToCatalog(prod)}
                  >
                    {approvingIds.has(prod.id)
                      ? "Aprobando..."
                      : prod.is_approved_to_catalog
                        ? "Aprobado"
                        : "Aprobar para el Catálogo"}
                  </ActionButton>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
