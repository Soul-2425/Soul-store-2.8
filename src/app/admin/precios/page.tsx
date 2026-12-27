"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  Coins,
  Lock,
  Percent,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type CatalogNode = Database["public"]["Tables"]["catalog_nodes"]["Row"];
type TierRule = Database["public"]["Tables"]["tier_price_rules"]["Row"];
type P2PConfig = Database["public"]["Tables"]["p2p_price_config"]["Row"];
type TargetRole = "CUSTOMER" | "RESELLER";
type TargetGrade = "GRADE_4" | "GRADE_3" | "GRADE_2" | "GRADE_1" | "SPECIAL";
type CurrencyCode = "USD" | "MXN" | "VES";
type EditMode = "MANUAL" | "PERCENT";

const GRADES: Array<{ code: TargetGrade; label: string; tag?: string }> = [
  { code: "GRADE_4", label: "Grado 4", tag: "Base" },
  { code: "GRADE_3", label: "Grado 3" },
  { code: "GRADE_2", label: "Grado 2" },
  { code: "GRADE_1", label: "Grado 1" },
  { code: "SPECIAL", label: "Especial" },
];

const CURRENCY_META: Record<CurrencyCode, { label: string; symbol: string; desc: string }> = {
  USD: { label: "USD / USDT", symbol: "$", desc: "Referencia base en dólares" },
  MXN: { label: "MXN (México)", symbol: "MX$", desc: "Pesos mexicanos (ideal para precio fijo)" },
  VES: { label: "VES (Venezuela)", symbol: "Bs.", desc: "Bolívares (tasa P2P o fijo local)" },
};

function ruleKey(
  nodeId: string,
  role: TargetRole,
  grade: TargetGrade,
  currency: CurrencyCode
): string {
  return `${nodeId}::${role}::${grade}::${currency}`;
}

export default function AdminPreciosPage() {
  const [nodes, setNodes] = useState<CatalogNode[]>([]);
  const [rules, setRules] = useState<TierRule[]>([]);
  const [p2p, setP2P] = useState<P2PConfig | null>(null);
  const [providerCostMap, setProviderCostMap] = useState<Record<string, number>>({});
  const [manualCostDrafts, setManualCostDrafts] = useState<Record<string, string>>({});

  // Borradores: montos manuales y porcentajes respecto a Grado 4
  const [manualDrafts, setManualDrafts] = useState<Record<string, string>>({});
  const [percentDrafts, setPercentDrafts] = useState<Record<string, string>>({});
  const [dirtyNodeIds, setDirtyNodeIds] = useState<Set<string>>(() => new Set());

  // Bloque 1: Dirección en el catálogo
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>("");
  const [selectedSublevelId, setSelectedSublevelId] = useState<string>("");
  const [search, setSearch] = useState("");

  // Bloque 2: Rol, Moneda, Modo (Manual / Porcentual) y Precio Fijo Local
  const [activeRole, setActiveRole] = useState<TargetRole>("CUSTOMER");
  const [activeCurrency, setActiveCurrency] = useState<CurrencyCode>("USD");
  const [editMode, setEditMode] = useState<EditMode>("MANUAL");
  const [fixedLocalEnabled, setFixedLocalEnabled] = useState<boolean>(true);

  // Herramienta rápida por lote
  const [batchGrade, setBatchGrade] = useState<TargetGrade>("GRADE_1");
  const [batchPercent, setBatchPercent] = useState("-5");

  const [loading, setLoading] = useState(true);
  const [savingNodeId, setSavingNodeId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);

  const load = async () => {
    setLoading(true);
    const supabase = createClient();
    const [{ data: allNodes }, { data: allRules }, { data: p2pRow }, { data: provProds }] =
      await Promise.all([
        supabase
          .from("catalog_nodes")
          .select("*")
          .eq("is_active", true)
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true }),
        supabase.from("tier_price_rules").select("*"),
        supabase.from("p2p_price_config").select("*").eq("id", 1).maybeSingle(),
        supabase
          .from("provider_products")
          .select("provider_id, external_product_id, provider_cost"),
      ]);

    const nodeList = allNodes ?? [];
    const ruleList = allRules ?? [];
    setNodes(nodeList);
    setRules(ruleList);
    setP2P(p2pRow ?? null);

    const costMap: Record<string, number> = {};
    for (const pp of provProds ?? []) {
      costMap[`${pp.provider_id}::${pp.external_product_id}`] = Number(pp.provider_cost);
    }
    setProviderCostMap(costMap);

    const initManual: Record<string, string> = {};
    const initPercent: Record<string, string> = {};
    for (const r of ruleList) {
      const cur = ((r.currency_code || "USD").toUpperCase() as CurrencyCode) || "USD";
      const k = ruleKey(
        r.catalog_node_id,
        r.target_role as TargetRole,
        r.target_grade as TargetGrade,
        cur
      );
      initManual[k] = String(Number(r.price_usd));
      if (typeof r.percent_delta === "number") {
        initPercent[k] = String(r.percent_delta);
      }
    }
    setManualDrafts(initManual);
    setPercentDrafts(initPercent);
    setDirtyNodeIds(new Set());
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const getRateForCurrency = (cur: CurrencyCode): number => {
    if (cur === "MXN") return Number(p2p?.tasa_mxn ?? 1);
    if (cur === "VES") return Number(p2p?.tasa_ves ?? 1);
    return 1;
  };

  const activeRate = getRateForCurrency(activeCurrency);
  const isLocalCurrency = activeCurrency !== "USD";
  // Siempre guardamos bajo la moneda seleccionada (USD, MXN o VES):
  // - is_fixed_local = true  -> monto fijo en moneda local (MXN / Bs.)
  // - is_fixed_local = false -> monto en USDT vinculado al Suiche P2P (se multiplica por tasa_ves / tasa_mxn)
  const effectiveStoreCurrency: CurrencyCode = activeCurrency;
  const isLinkedToP2P = isLocalCurrency && !fixedLocalEnabled;
  const inputCurrencyLabel = isLinkedToP2P ? "USDT" : activeCurrency;
  const inputCurrencySymbol = isLinkedToP2P ? "$" : CURRENCY_META[activeCurrency].symbol;

  const handleSelectCurrency = (cur: CurrencyCode) => {
    setActiveCurrency(cur);
    if (cur === "VES") {
      // VES por defecto vinculado al Suiche P2P (valor en USDT * tasa VES)
      setFixedLocalEnabled(false);
    } else if (cur === "MXN") {
      // MXN por defecto fijo local
      setFixedLocalEnabled(true);
    }
  };

  // Precio base de Grado 4 para un producto en la unidad de entrada actual (USDT si es USD o vinculado a P2P; local si es fijo)
  const getGrade4ReferencePrice = (prod: CatalogNode): number => {
    const g4Key = ruleKey(prod.id, activeRole, "GRADE_4", effectiveStoreCurrency);
    const customG4 = Number(manualDrafts[g4Key]);
    if (manualDrafts[g4Key]?.trim() && Number.isFinite(customG4) && customG4 > 0) {
      return customG4;
    }

    const baseUsd = Number(prod.price ?? 0);
    if (isLocalCurrency && fixedLocalEnabled) {
      return Number((baseUsd * activeRate).toFixed(2));
    }
    return baseUsd;
  };

  const buildParentPath = (node: CatalogNode): string => {
    const parts: string[] = [];
    let cur = node.parent_id ? byId.get(node.parent_id) : undefined;
    let guard = 0;
    while (cur && guard < 6) {
      parts.unshift(cur.name);
      cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
      guard++;
    }
    return parts.join(" › ");
  };

  const getAncestorIds = (node: CatalogNode): Set<string> => {
    const set = new Set<string>();
    let cur = node.parent_id ? byId.get(node.parent_id) : undefined;
    let guard = 0;
    while (cur && guard < 8) {
      set.add(cur.id);
      cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
      guard++;
    }
    return set;
  };

  const purchasableProducts = useMemo(
    () =>
      nodes.filter(
        (n) =>
          n.is_direct_to_info ||
          n.level_type === "INFO_FINAL" ||
          typeof n.price === "number"
      ),
    [nodes]
  );

  const productCountByContainer = useMemo(() => {
    const counts = new Map<string, number>();
    for (const prod of purchasableProducts) {
      const ancestors = getAncestorIds(prod);
      for (const ancId of ancestors) {
        counts.set(ancId, (counts.get(ancId) ?? 0) + 1);
      }
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchasableProducts, byId]);

  const rootCategories = useMemo(
    () => nodes.filter((n) => n.parent_id === null && n.level_type === "CATEGORY"),
    [nodes]
  );

  const subcategories = useMemo(() => {
    if (!selectedCategoryId) return [];
    return nodes.filter(
      (n) =>
        n.parent_id === selectedCategoryId &&
        (n.level_type !== "INFO_FINAL" || (productCountByContainer.get(n.id) ?? 0) > 0)
    );
  }, [nodes, selectedCategoryId, productCountByContainer]);

  const deeperContainers = useMemo(() => {
    if (!selectedSubcategoryId) return [];
    return nodes.filter(
      (n) =>
        n.parent_id === selectedSubcategoryId &&
        (!n.is_direct_to_info || (productCountByContainer.get(n.id) ?? 0) > 0) &&
        n.level_type !== "INFO_FINAL"
    );
  }, [nodes, selectedSubcategoryId, productCountByContainer]);

  const deepestSelectedId =
    selectedSublevelId || selectedSubcategoryId || selectedCategoryId || "";

  const selectedBreadcrumbs = useMemo(() => {
    const list: string[] = [];
    if (selectedCategoryId && byId.has(selectedCategoryId)) {
      list.push(byId.get(selectedCategoryId)!.name);
    }
    if (selectedSubcategoryId && byId.has(selectedSubcategoryId)) {
      list.push(byId.get(selectedSubcategoryId)!.name);
    }
    if (selectedSublevelId && byId.has(selectedSublevelId)) {
      list.push(byId.get(selectedSublevelId)!.name);
    }
    return list;
  }, [selectedCategoryId, selectedSubcategoryId, selectedSublevelId, byId]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchasableProducts.filter((prod) => {
      if (deepestSelectedId) {
        const ancestors = getAncestorIds(prod);
        if (prod.id !== deepestSelectedId && !ancestors.has(deepestSelectedId)) {
          return false;
        }
      }
      if (!q) return true;
      return (
        prod.name.toLowerCase().includes(q) ||
        buildParentPath(prod).toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchasableProducts, deepestSelectedId, search, byId]);

  const handleSelectCategory = (catId: string) => {
    setSelectedCategoryId(catId);
    setSelectedSubcategoryId("");
    setSelectedSublevelId("");
  };

  const handleSelectSubcategory = (subId: string) => {
    setSelectedSubcategoryId(subId);
    setSelectedSublevelId("");
  };

  const handleManualCellChange = (nodeId: string, grade: TargetGrade, rawVal: string) => {
    const key = ruleKey(nodeId, activeRole, grade, effectiveStoreCurrency);
    setManualDrafts((prev) => ({ ...prev, [key]: rawVal }));
    setDirtyNodeIds((prev) => new Set(prev).add(nodeId));
  };

  const handlePercentCellChange = (prod: CatalogNode, grade: TargetGrade, rawPct: string) => {
    const key = ruleKey(prod.id, activeRole, grade, effectiveStoreCurrency);
    setPercentDrafts((prev) => ({ ...prev, [key]: rawPct }));

    const pct = Number(rawPct);
    if (rawPct.trim() === "") {
      setManualDrafts((prev) => ({ ...prev, [key]: "" }));
    } else if (Number.isFinite(pct)) {
      const refG4 = getGrade4ReferencePrice(prod);
      const computed = Math.max(0.01, Number((refG4 * (1 + pct / 100)).toFixed(2)));
      setManualDrafts((prev) => ({ ...prev, [key]: String(computed) }));
    }
    setDirtyNodeIds((prev) => new Set(prev).add(prod.id));
  };

  const applyBatchPercent = () => {
    const pct = Number(batchPercent);
    if (!Number.isFinite(pct) || pct < -95 || pct > 300) {
      toast.error("Ingresa un porcentaje válido (ej. -5 para 5% menos o +10 para 10% más).");
      return;
    }
    if (filteredProducts.length === 0) {
      toast.error("No hay productos en esta dirección.");
      return;
    }

    const nextManual = { ...manualDrafts };
    const nextPercent = { ...percentDrafts };
    const nextDirty = new Set(dirtyNodeIds);
    let applied = 0;

    for (const prod of filteredProducts) {
      const refG4 = getGrade4ReferencePrice(prod);
      if (refG4 <= 0) continue;
      const key = ruleKey(prod.id, activeRole, batchGrade, effectiveStoreCurrency);
      const computed = Math.max(0.01, Number((refG4 * (1 + pct / 100)).toFixed(2)));

      nextManual[key] = String(computed);
      nextPercent[key] = String(pct);
      nextDirty.add(prod.id);
      applied += 1;
    }

    setManualDrafts(nextManual);
    setPercentDrafts(nextPercent);
    setDirtyNodeIds(nextDirty);
    toast.success(
      `${applied} precios calculados (${pct >= 0 ? `+${pct}` : pct}% vs Grado 4) en ${effectiveStoreCurrency}. Pulsa "Guardar Todos".`
    );
  };

  const saveNodesPrices = async (targetIds: string[]) => {
    if (targetIds.length === 0) return;

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Sesión expirada. Inicia sesión nuevamente.");
      return;
    }

    const upserts: Array<Database["public"]["Tables"]["tier_price_rules"]["Insert"]> = [];
    const deletes: Array<{
      nodeId: string;
      role: TargetRole;
      grade: TargetGrade;
      currency: CurrencyCode;
    }> = [];

    const existingRuleSet = new Set(
      rules.map((r) =>
        ruleKey(
          r.catalog_node_id,
          r.target_role as TargetRole,
          r.target_grade as TargetGrade,
          ((r.currency_code || "USD").toUpperCase() as CurrencyCode) || "USD"
        )
      )
    );

    const isFixedLocal = isLocalCurrency && fixedLocalEnabled;

    for (const nodeId of targetIds) {
      for (const g of GRADES) {
        const key = ruleKey(nodeId, activeRole, g.code, effectiveStoreCurrency);
        const raw = (manualDrafts[key] ?? "").trim();
        if (raw === "") {
          if (existingRuleSet.has(key)) {
            deletes.push({
              nodeId,
              role: activeRole,
              grade: g.code,
              currency: effectiveStoreCurrency,
            });
          }
          continue;
        }
        const num = Number(raw);
        if (!Number.isFinite(num) || num < 0) {
          toast.error(`Precio inválido en ${byId.get(nodeId)?.name ?? nodeId} (${g.label}).`);
          return;
        }
        const rawPct = (percentDrafts[key] ?? "").trim();
        const parsedPct = rawPct !== "" && Number.isFinite(Number(rawPct)) ? Number(rawPct) : null;

        upserts.push({
          catalog_node_id: nodeId,
          target_role: activeRole,
          target_grade: g.code,
          currency_code: effectiveStoreCurrency,
          price_usd: Number(num.toFixed(4)),
          pricing_mode: editMode,
          percent_delta: editMode === "PERCENT" ? parsedPct : null,
          is_fixed_local: isFixedLocal,
          updated_by_admin_id: user.id,
        });
      }
    }

    if (upserts.length > 0) {
      const { error } = await supabase.from("tier_price_rules").upsert(upserts, {
        onConflict: "catalog_node_id,target_role,target_grade,currency_code",
      });
      if (error) {
        toast.error(error.message);
        return;
      }
    }

    if (deletes.length > 0) {
      await Promise.all(
        deletes.map((d) =>
          supabase
            .from("tier_price_rules")
            .delete()
            .eq("catalog_node_id", d.nodeId)
            .eq("target_role", d.role)
            .eq("target_grade", d.grade)
            .eq("currency_code", d.currency)
        )
      );
    }

    await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});

    const { data: freshRules } = await supabase.from("tier_price_rules").select("*");
    if (freshRules) setRules(freshRules);

    setDirtyNodeIds((prev) => {
      const next = new Set(prev);
      targetIds.forEach((id) => next.delete(id));
      return next;
    });

    toast.success(
      targetIds.length === 1
        ? `Precios guardados para ${activeCurrency} (${isFixedLocal ? "Fijo local" : isLinkedToP2P ? "USDT × Suiche P2P" : "USD"})`
        : `Precios guardados para ${targetIds.length} productos en ${activeCurrency}`
    );
  };

  const currencySymbol = inputCurrencySymbol;
  const isCustomerUsd = activeRole === "CUSTOMER" && activeCurrency === "USD";
  const showSeparateReferenceCol = activeRole === "RESELLER" || isCustomerUsd;
  const editableGrades = isCustomerUsd
    ? GRADES.filter((g) => g.code !== "GRADE_4")
    : GRADES;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
            Gestor de Precios
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Los precios base fijados en el catálogo corresponden a <strong>Grado 4</strong>. Elige
            la dirección, el rol, la moneda y si deseas fijar precios manuales, porcentuales o fijos
            en moneda local.
          </p>
        </div>

        {dirtyNodeIds.size > 0 && (
          <ActionButton
            variant="tactile"
            disabled={savingAll}
            onClick={async () => {
              setSavingAll(true);
              try {
                await saveNodesPrices(Array.from(dirtyNodeIds));
              } finally {
                setSavingAll(false);
              }
            }}
          >
            <Save className="h-4 w-4" />
            <span>{savingAll ? "Guardando..." : `Guardar Todos (${dirtyNodeIds.size})`}</span>
          </ActionButton>
        )}
      </div>

      {/* BLOQUE 1: Selector detallado de Dirección ya creada */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <span className="font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
            1. Seleccionar Dirección del Catálogo
          </span>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar dirección o producto..."
              className="w-full rounded-full border border-[var(--border-hairline)] bg-[var(--surface-base)] py-1.5 pl-8 pr-3 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
            />
          </div>
        </div>

        {/* Nivel 1: Categorías Principales */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[var(--ink-primary)]">
            Categoría Principal
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleSelectCategory("")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] ${
                selectedCategoryId === ""
                  ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/20 text-[var(--accent-yellow)]"
                  : "border-white/15 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:text-white"
              }`}
            >
              {selectedCategoryId === "" && <Check className="h-3.5 w-3.5" />}
              <span>Todas</span>
              <span className="rounded-full bg-black/40 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                {purchasableProducts.length}
              </span>
            </button>

            {rootCategories.map((cat) => {
              const isSelected = selectedCategoryId === cat.id;
              const count = productCountByContainer.get(cat.id) ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] ${
                    isSelected
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-white shadow-[0_0_12px_rgba(255,45,85,0.28)]"
                      : "border-white/15 bg-[var(--surface-base)] text-[var(--ink-primary)] hover:border-[var(--accent-yellow)]/60 hover:text-[var(--accent-yellow)]"
                  }`}
                >
                  {isSelected && <Check className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />}
                  <span>{cat.name}</span>
                  <span className="rounded-full bg-black/40 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nivel 2: Subcategorías */}
        {selectedCategoryId && subcategories.length > 0 && (
          <div className="space-y-2 rounded-xl border border-white/10 bg-[var(--surface-base)] p-3.5">
            <span className="block text-xs font-semibold text-[var(--ink-primary)]">
              Subcategoría dentro de &quot;{byId.get(selectedCategoryId)?.name}&quot;
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSelectSubcategory("")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  selectedSubcategoryId === ""
                    ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/20 text-[var(--accent-yellow)]"
                    : "border-white/15 bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-white"
                }`}
              >
                {selectedSubcategoryId === "" && <Check className="h-3.5 w-3.5" />}
                <span>Todas en {byId.get(selectedCategoryId)?.name}</span>
              </button>

              {subcategories.map((sub) => {
                const isSelected = selectedSubcategoryId === sub.id;
                const count = productCountByContainer.get(sub.id) ?? 0;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectSubcategory(sub.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-white"
                        : "border-white/15 bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-yellow)]/60"
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />}
                    <span>{sub.name}</span>
                    <span className="rounded-full bg-black/40 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Nivel 3: Subniveles adicionales */}
        {selectedSubcategoryId && deeperContainers.length > 0 && (
          <div className="space-y-2 rounded-xl border border-white/10 bg-[var(--surface-base)] p-3.5">
            <span className="block text-xs font-semibold text-[var(--ink-primary)]">
              Subnivel dentro de &quot;{byId.get(selectedSubcategoryId)?.name}&quot;
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedSublevelId("")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  selectedSublevelId === ""
                    ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/20 text-[var(--accent-yellow)]"
                    : "border-white/15 bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-white"
                }`}
              >
                {selectedSublevelId === "" && <Check className="h-3.5 w-3.5" />}
                <span>Todos</span>
              </button>

              {deeperContainers.map((lvl) => {
                const isSelected = selectedSublevelId === lvl.id;
                const count = productCountByContainer.get(lvl.id) ?? 0;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setSelectedSublevelId(lvl.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-white"
                        : "border-white/15 bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />}
                    <span>{lvl.name}</span>
                    <span className="rounded-full bg-black/40 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Ruta seleccionada */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/10 bg-black/35 px-3 py-2 font-mono text-[11px]">
          <span className="text-[var(--ink-muted)]">Dirección seleccionada:</span>
          {selectedBreadcrumbs.length > 0 ? (
            selectedBreadcrumbs.map((part, idx) => (
              <span
                key={`${part}-${idx}`}
                className="inline-flex items-center gap-1 font-bold text-[var(--accent-yellow)]"
              >
                {idx > 0 && <ChevronRight className="h-3 w-3 text-[var(--ink-muted)]" />}
                <span>{part}</span>
              </span>
            ))
          ) : (
            <span className="font-bold text-white">Todo el catálogo</span>
          )}
          <span className="ml-auto text-[var(--ink-muted)] tabular-nums">
            {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "producto" : "productos"}
          </span>
        </div>
      </section>

      {/* BLOQUE 2: Rol + Moneda + Modo (Manual vs Porcentual) + Precio Fijo Local */}
      <section className="space-y-5 rounded-2xl border border-[var(--accent-yellow)]/35 bg-[var(--surface-elevated)] p-5">
        {/* 2A. Rol */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent-yellow)]" />
              <span className="font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
                2. Rol al que se le modificarán los precios
              </span>
            </div>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              Editando:{" "}
              <strong className="text-white">
                {activeRole === "RESELLER" ? "Revendedores (RESELLER)" : "Clientes (CUSTOMER)"}
              </strong>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                {
                  id: "CUSTOMER" as const,
                  title: "Clientes (CUSTOMER)",
                  desc: "Grado 4 es el precio base fijado en catálogo; configura Grado 3 a Especial.",
                },
                {
                  id: "RESELLER" as const,
                  title: "Revendedores (RESELLER)",
                  desc: "Tarifas mayoristas independientes para cuentas Revendedor.",
                },
              ] as const
            ).map((roleItem) => {
              const isActive = activeRole === roleItem.id;
              return (
                <button
                  key={roleItem.id}
                  type="button"
                  onClick={() => setActiveRole(roleItem.id)}
                  className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.99] ${
                    isActive
                      ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/15 text-white"
                      : "border-white/10 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:border-white/25 hover:text-white"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-sm font-bold text-white">{roleItem.title}</span>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-yellow)] px-2 py-0.5 font-mono text-[10px] font-bold text-black">
                        <Check className="h-3 w-3" /> ACTIVO
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[var(--ink-muted)]">{roleItem.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2B. Moneda de fijación + Suiche Precio Fijo Local (MXN / VES) */}
        <div className="grid gap-4 border-t border-white/10 pt-4 lg:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-[var(--accent-yellow)]" />
              <span className="font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
                3. Moneda para esta fijación
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(["USD", "MXN", "VES"] as const).map((cur) => {
                const isActive = activeCurrency === cur;
                const rateLabel =
                  cur === "MXN" && p2p
                    ? ` · Tasa ${Number(p2p.tasa_mxn).toFixed(2)}`
                    : cur === "VES" && p2p
                      ? ` · Tasa ${Number(p2p.tasa_ves).toFixed(2)}`
                      : "";
                return (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => handleSelectCurrency(cur)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] ${
                      isActive
                        ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/20 text-[var(--accent-yellow)]"
                        : "border-white/15 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:text-white"
                    }`}
                  >
                    {isActive && <Check className="h-3.5 w-3.5" />}
                    <span>
                      {CURRENCY_META[cur].label}
                      {rateLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {isLocalCurrency && (
              <div
                className={`space-y-2.5 rounded-xl border p-3.5 ${
                  isLinkedToP2P
                    ? "border-[var(--accent-yellow)]/45 bg-[var(--accent-yellow)]/10"
                    : "border-emerald-500/35 bg-emerald-500/10"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`flex items-center gap-1.5 text-xs font-bold ${
                      isLinkedToP2P ? "text-[var(--accent-yellow)]" : "text-emerald-300"
                    }`}
                  >
                    {isLinkedToP2P ? (
                      <RefreshCw className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isLinkedToP2P
                        ? `Vinculado al Suiche P2P (${p2p?.modo_automatico ? "Automático Binance P2P" : "Manual"} · 1 USDT = ${CURRENCY_META[activeCurrency].symbol} ${activeRate.toFixed(2)})`
                        : `Precio Fijo en ${activeCurrency} (ignora tasa P2P)`}
                    </span>
                  </span>

                  <Link
                    href="/admin/p2p"
                    className="font-mono text-[10px] text-[var(--ink-muted)] underline hover:text-[var(--accent-yellow)]"
                  >
                    Ver Suiche P2P →
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFixedLocalEnabled(false)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left text-[11px] font-bold transition-[border-color,background-color] duration-150 ${
                      isLinkedToP2P
                        ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/20 text-white"
                        : "border-white/15 bg-black/30 text-[var(--ink-muted)] hover:text-white"
                    }`}
                  >
                    <span className="block">Vinculado a Suiche P2P</span>
                    <span className="font-normal text-[10px] text-[var(--ink-muted)]">
                      Pones USDT × tasa {activeCurrency}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFixedLocalEnabled(true)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left text-[11px] font-bold transition-[border-color,background-color] duration-150 ${
                      fixedLocalEnabled
                        ? "border-emerald-400 bg-emerald-400/20 text-white"
                        : "border-white/15 bg-black/30 text-[var(--ink-muted)] hover:text-white"
                    }`}
                  >
                    <span className="block">Precio Fijo en {activeCurrency}</span>
                    <span className="font-normal text-[10px] text-[var(--ink-muted)]">
                      No varía con Binance P2P
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2C. Modo de edición: Manual vs Porcentual */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[var(--accent-yellow)]" />
              <span className="font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
                4. Modo de modificación de precios
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditMode("MANUAL")}
                className={`cursor-pointer rounded-xl border p-3 text-left transition-[border-color,background-color] duration-150 ${
                  editMode === "MANUAL"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-white"
                    : "border-white/15 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:text-white"
                }`}
              >
                <span className="block text-xs font-bold text-white">Manual (Precio exacto)</span>
                <span className="mt-0.5 block text-[11px] text-[var(--ink-muted)]">
                  {isLinkedToP2P
                    ? `Escribes el valor en USDT y se multiplica por la tasa P2P de ${activeCurrency}.`
                    : `Tú escribes el monto exacto en ${inputCurrencyLabel} en cada celda.`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setEditMode("PERCENT")}
                className={`cursor-pointer rounded-xl border p-3 text-left transition-[border-color,background-color] duration-150 ${
                  editMode === "PERCENT"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-white"
                    : "border-white/15 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:text-white"
                }`}
              >
                <span className="block text-xs font-bold text-white">Porcentual (% vs Grado 4)</span>
                <span className="mt-0.5 block text-[11px] text-[var(--ink-muted)]">
                  Fijas % de descuento o aumento respecto a Grado 4 (ej. -5%, -10%).
                </span>
              </button>
            </div>

            {editMode === "PERCENT" && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[var(--surface-base)] p-3 text-xs">
                <Percent className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">Lote rápido:</span>
                <select
                  aria-label="Grado destino"
                  value={isCustomerUsd && batchGrade === "GRADE_4" ? "GRADE_3" : batchGrade}
                  onChange={(e) => setBatchGrade(e.target.value as TargetGrade)}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1 font-mono text-xs text-[var(--ink-primary)]"
                >
                  {editableGrades.map((g) => (
                    <option key={g.code} value={g.code}>
                      {g.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.5"
                  value={batchPercent}
                  onChange={(e) => setBatchPercent(e.target.value)}
                  className="w-20 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1 font-mono text-xs tabular-nums text-[var(--ink-primary)]"
                />
                <span className="font-mono text-[var(--ink-muted)]">%</span>
                <ActionButton
                  variant="highlight"
                  className="px-3 py-1 text-xs"
                  onClick={applyBatchPercent}
                >
                  Aplicar ({filteredProducts.length})
                </ActionButton>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* BLOQUE 3: Tabla de precios por rango */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-base)] font-mono uppercase text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-3">Producto</th>
              <th className="px-3 py-3 text-right">
                <span className="block text-emerald-300">Costo Proveedor</span>
                <span className="text-[9px] text-[var(--ink-muted)]">
                  {isLocalCurrency ? `USD / ${activeCurrency}` : "USD"}
                </span>
              </th>
              {showSeparateReferenceCol && (
                <th className="px-3 py-3 text-right">
                  <span className="block text-[var(--accent-yellow)]">
                    {activeRole === "RESELLER" ? "Cliente (G4)" : "Grado 4 (Fijado)"}
                  </span>
                  <span className="text-[9px] text-[var(--ink-muted)]">
                    {isLinkedToP2P ? `USDT → ${activeCurrency}` : inputCurrencyLabel}
                  </span>
                </th>
              )}
              {editableGrades.map((g) => (
                <th key={g.code} className="px-2.5 py-3 text-center">
                  <span className="block text-[var(--accent-yellow)]">
                    {g.label}
                    {g.tag ? ` · ${g.tag}` : ""}
                  </span>
                  <span className="text-[9px] text-[var(--ink-muted)]">
                    {editMode === "PERCENT"
                      ? "% vs G4"
                      : isLinkedToP2P
                        ? `USDT × ${activeCurrency}`
                        : inputCurrencyLabel}
                  </span>
                </th>
              ))}
              <th className="px-4 py-3 text-right">Guardar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {loading ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center font-mono text-[var(--ink-muted)]">
                  Cargando productos y reglas de precio...
                </td>
              </tr>
            ) : filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center font-mono text-[var(--ink-muted)]">
                  No hay productos en esta dirección.
                </td>
              </tr>
            ) : (
              filteredProducts.map((prod) => {
                const path = buildParentPath(prod);
                const isDirty = dirtyNodeIds.has(prod.id);
                const isSavingThis = savingNodeId === prod.id;
                const refG4 = getGrade4ReferencePrice(prod);
                const apiCostUsd =
                  prod.provider_id && prod.external_provider_sku
                    ? providerCostMap[`${prod.provider_id}::${prod.external_provider_sku}`]
                    : undefined;
                const hasApiCost = typeof apiCostUsd === "number" && Number.isFinite(apiCostUsd);
                const effectiveCostUsd = hasApiCost
                  ? apiCostUsd
                  : manualCostDrafts[prod.id]?.trim()
                    ? Number(manualCostDrafts[prod.id])
                    : null;

                return (
                  <tr
                    key={prod.id}
                    className={
                      isDirty ? "bg-[var(--accent-yellow)]/[0.04]" : "hover:bg-white/[0.02]"
                    }
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--ink-primary)]">{prod.name}</p>
                      {path && (
                        <p className="font-mono text-[10px] text-[var(--ink-muted)]">{path}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {hasApiCost ? (
                        <div>
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                            <span>${apiCostUsd.toFixed(2)}</span>
                            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.2 text-[9px] uppercase">
                              API
                            </span>
                          </span>
                          {isLocalCurrency && activeRate > 0 && (
                            <span className="block text-[10px] text-[var(--ink-muted)]">
                              ≈ {CURRENCY_META[activeCurrency].symbol}{" "}
                              {(apiCostUsd * activeRate).toFixed(2)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={manualCostDrafts[prod.id] ?? ""}
                          onChange={(e) =>
                            setManualCostDrafts((prev) => ({
                              ...prev,
                              [prod.id]: e.target.value,
                            }))
                          }
                          placeholder="Costo $"
                          title="Costo referencial manual en USD"
                          className="w-20 rounded-lg border border-white/10 bg-[var(--surface-base)] px-2 py-1 text-right font-mono text-[11px] tabular-nums text-[var(--ink-muted)] placeholder:text-[var(--ink-muted)]/40 focus:border-emerald-400 focus:text-white focus:outline-none"
                        />
                      )}
                    </td>
                    {showSeparateReferenceCol && (
                      <td className="px-3 py-3 text-right font-mono font-bold tabular-nums text-[var(--accent-yellow)]">
                        {refG4 > 0 ? (
                          <div>
                            <span>
                              {currencySymbol}
                              {refG4.toFixed(2)}
                            </span>
                            {isLinkedToP2P && (
                              <span className="block text-[10px] font-normal text-[var(--ink-muted)]">
                                ≈ {CURRENCY_META[activeCurrency].symbol}{" "}
                                {(refG4 * activeRate).toFixed(2)}
                              </span>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    )}
                    {editableGrades.map((g) => {
                      const key = ruleKey(prod.id, activeRole, g.code, effectiveStoreCurrency);
                      const manualVal = manualDrafts[key] ?? "";
                      const pctVal = percentDrafts[key] ?? "";
                      const numericVal = manualVal.trim() !== "" ? Number(manualVal) : NaN;
                      const p2pPreview =
                        isLinkedToP2P && Number.isFinite(numericVal) && numericVal > 0
                          ? (numericVal * activeRate).toFixed(2)
                          : null;
                      const cellUsdEquivalent = Number.isFinite(numericVal)
                        ? isLocalCurrency && fixedLocalEnabled && activeRate > 0
                          ? numericVal / activeRate
                          : numericVal
                        : NaN;
                      const isBelowCost =
                        effectiveCostUsd !== null &&
                        Number.isFinite(effectiveCostUsd) &&
                        Number.isFinite(cellUsdEquivalent) &&
                        cellUsdEquivalent < effectiveCostUsd;

                      return (
                        <td key={g.code} className="px-2 py-2.5 text-center">
                          {editMode === "MANUAL" ? (
                            <div className="space-y-1">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={manualVal}
                                onChange={(e) =>
                                  handleManualCellChange(prod.id, g.code, e.target.value)
                                }
                                placeholder={refG4 > 0 ? refG4.toFixed(2) : "0.00"}
                                className={`w-24 rounded-lg border bg-[var(--surface-base)] px-2 py-1.5 text-center font-mono text-xs tabular-nums text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/45 focus:outline-none ${
                                  isBelowCost
                                    ? "border-red-500/80 text-red-300 focus:border-red-400"
                                    : "border-[var(--border-hairline)] focus:border-[var(--accent-yellow)]"
                                }`}
                              />
                              {isBelowCost && (
                                <span className="block font-mono text-[9px] font-bold text-red-400">
                                  Menor al costo
                                </span>
                              )}
                              {p2pPreview && (
                                <span className="block font-mono text-[10px] tabular-nums text-emerald-300">
                                  ≈ {CURRENCY_META[activeCurrency].symbol} {p2pPreview}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <input
                                type="number"
                                step="0.5"
                                value={pctVal}
                                onChange={(e) =>
                                  handlePercentCellChange(prod, g.code, e.target.value)
                                }
                                placeholder="0%"
                                className="w-20 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2 py-1 text-center font-mono text-xs tabular-nums text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/45 focus:border-[var(--accent-yellow)] focus:outline-none"
                              />
                              {manualVal && (
                                <span className="block font-mono text-[10px] tabular-nums text-emerald-300">
                                  {currencySymbol}
                                  {Number(manualVal).toFixed(2)}
                                  {p2pPreview
                                    ? ` · ${CURRENCY_META[activeCurrency].symbol}${p2pPreview}`
                                    : ""}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-right">
                      <ActionButton
                        variant={isDirty ? "highlight" : "hairline"}
                        disabled={isSavingThis}
                        className="px-3 py-1.5 text-xs"
                        onClick={async () => {
                          setSavingNodeId(prod.id);
                          try {
                            await saveNodesPrices([prod.id]);
                          } finally {
                            setSavingNodeId(null);
                          }
                        }}
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{isSavingThis ? "..." : "Guardar"}</span>
                      </ActionButton>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
