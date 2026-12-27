"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, Loader2, Zap } from "lucide-react";
import { PriceTag } from "@/components/catalog/price-tag";
import { DirectCheckout } from "@/components/catalog/direct-checkout";
import { resolveUnitPriceUsd, type PricingGrade, type PricingRole } from "@/lib/pricing/engine";
import type { Database } from "@/lib/types/database.types";

type CatalogNode = Database["public"]["Tables"]["catalog_nodes"]["Row"];
type TierRule = Database["public"]["Tables"]["tier_price_rules"]["Row"];
type PaymentMethod = Database["public"]["Tables"]["payment_methods"]["Row"];
type CurrencyRow = Database["public"]["Tables"]["currencies"]["Row"];

const ROLES: Array<{ code: PricingRole; label: string }> = [
  { code: "CUSTOMER", label: "Cliente (CUSTOMER)" },
  { code: "RESELLER", label: "Revendedor (RESELLER)" },
];

const GRADES: Array<{ code: PricingGrade; label: string }> = [
  { code: "GRADE_4", label: "Grado 4" },
  { code: "GRADE_3", label: "Grado 3" },
  { code: "GRADE_2", label: "Grado 2" },
  { code: "GRADE_1", label: "Grado 1" },
  { code: "SPECIAL", label: "Especial" },
];

function isNextImageOptimizable(src: string): boolean {
  return src.startsWith("/") || src.includes("kyannwxshqlrvuegkejr.supabase.co");
}

function resolvePricingMapsForNodes(
  nodesToResolve: CatalogNode[],
  rules: TierRule[],
  role: PricingRole,
  grade: PricingGrade
) {
  const priceUsdById: Record<string, number | null> = {};
  const fixedLocalById: Record<string, Record<string, number>> = {};
  const p2pUsdOverrideById: Record<string, Record<string, number>> = {};

  const filtered = rules.filter(
    (r) => r.target_role === role && r.target_grade === grade
  );

  const usdRuleByNode = new Map<string, TierRule>();
  for (const r of filtered) {
    const cur = (r.currency_code || "USD").toUpperCase();
    if (cur === "USD") {
      usdRuleByNode.set(r.catalog_node_id, r);
    } else if (r.is_fixed_local) {
      if (!fixedLocalById[r.catalog_node_id]) fixedLocalById[r.catalog_node_id] = {};
      fixedLocalById[r.catalog_node_id][cur] = Number(r.price_usd);
    } else {
      if (!p2pUsdOverrideById[r.catalog_node_id]) p2pUsdOverrideById[r.catalog_node_id] = {};
      p2pUsdOverrideById[r.catalog_node_id][cur] = Number(r.price_usd);
    }
  }

  for (const n of nodesToResolve) {
    const usdRule = usdRuleByNode.get(n.id) ?? null;
    if (typeof n.price === "number" || usdRule) {
      priceUsdById[n.id] = resolveUnitPriceUsd({
        node: n,
        role,
        grade,
        tierRule: usdRule,
      });
    } else {
      priceUsdById[n.id] = null;
    }
  }

  return { priceUsdById, fixedLocalById, p2pUsdOverrideById };
}

export function CatalogViewClient({
  node,
  parent,
  childrenNodes,
  showDirectCheckout,
  paymentMethods,
  currencies,
  stockCount,
  userEmail,
  userDisplayName,
  userId,
  walletBalanceUsd,
  isStaff,
  initialRole,
  initialGrade,
  tierRules,
}: {
  node: CatalogNode;
  parent: { id: string; name: string; slug: string } | null;
  childrenNodes: CatalogNode[];
  showDirectCheckout: boolean;
  paymentMethods: PaymentMethod[];
  currencies: CurrencyRow[];
  stockCount: number | null;
  userEmail: string;
  userDisplayName: string;
  userId: string | null;
  walletBalanceUsd: number;
  isStaff: boolean;
  initialRole: PricingRole;
  initialGrade: PricingGrade;
  tierRules: TierRule[];
}) {
  const [previewRole, setPreviewRole] = useState<PricingRole>(initialRole);
  const [previewGrade, setPreviewGrade] = useState<PricingGrade>(initialGrade);
  const [navigatingBack, setNavigatingBack] = useState(false);

  const activeRole = isStaff ? previewRole : initialRole;
  const activeGrade = isStaff ? previewGrade : initialGrade;

  const { priceUsdById, fixedLocalById, p2pUsdOverrideById } = useMemo(() => {
    const targets = showDirectCheckout ? [node] : [node, ...childrenNodes];
    return resolvePricingMapsForNodes(targets, tierRules, activeRole, activeGrade);
  }, [node, childrenNodes, showDirectCheckout, tierRules, activeRole, activeGrade]);

  const resolvedNodePrice = priceUsdById[node.id] ?? node.price;
  const resolvedNode = useMemo(
    () => ({
      ...node,
      price: resolvedNodePrice,
    }),
    [node, resolvedNodePrice]
  );

  const backHref = parent ? `/c/${parent.slug}` : "/";
  const backLabel = parent ? `Volver a ${parent.name}` : "Volver al catálogo";

  return (
    <>
      {/* Barra superior: Botón Volver táctil e instantáneo (1 toque en PC y móvil) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={backHref}
            prefetch={true}
            onClick={() => setNavigatingBack(true)}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[var(--surface-elevated)] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)] transition-[border-color,background-color,color,transform] duration-150 hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)]"
          >
            {navigatingBack ? (
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-yellow)]" />
            ) : (
              <ArrowLeft className="h-4 w-4 text-[var(--accent-yellow)]" />
            )}
            <span>{backLabel}</span>
          </Link>

          {parent && (
            <Link
              href="/"
              prefetch={true}
              className="inline-flex min-h-[42px] cursor-pointer items-center rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 font-mono text-[11px] uppercase text-[var(--ink-muted)] hover:border-white/25 hover:text-white active:scale-[0.97]"
            >
              Inicio
            </Link>
          )}
        </div>

        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1 font-mono text-[11px] uppercase text-[var(--accent-pink)]">
          {node.level_type}
        </span>
      </div>

      {/* Selector de Vista Previa de Precios por Rango (EXCLUSIVO ADMIN / STAFF) */}
      {isStaff && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-yellow)]/45 bg-[var(--accent-yellow)]/10 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0 text-[var(--accent-yellow)]" />
            <span className="font-mono text-[11px] font-bold uppercase text-[var(--accent-yellow)]">
              Vista previa Admin — Precios por rango:
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Simular rol de precios"
              value={previewRole}
              onChange={(e) => setPreviewRole(e.target.value as PricingRole)}
              className="cursor-pointer rounded-full border border-[var(--accent-yellow)]/50 bg-[#141216] px-3 py-1.5 font-mono text-xs font-semibold text-white focus:border-[var(--accent-yellow)] focus:outline-none"
            >
              {ROLES.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Simular grado de precios"
              value={previewGrade}
              onChange={(e) => setPreviewGrade(e.target.value as PricingGrade)}
              className="cursor-pointer rounded-full border border-[var(--accent-yellow)]/50 bg-[#141216] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--accent-yellow)] focus:border-[var(--accent-yellow)] focus:outline-none"
            >
              {GRADES.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.label} ({g.code})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Encabezado del nodo */}
      <section className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            {node.image && (
              <Image
                src={node.image}
                alt={node.name}
                width={80}
                height={80}
                sizes="80px"
                unoptimized={!isNextImageOptimizable(node.image)}
                className="h-20 w-20 border border-[var(--border-hairline)] object-cover"
              />
            )}
            <div className="space-y-2">
              <h1 className="font-[var(--font-display)] text-[clamp(1.8rem,4vw,3rem)] font-bold leading-tight text-[var(--ink-primary)]">
                {node.name}
              </h1>
              {node.service_instructions && (
                <p className="max-w-3xl text-sm leading-relaxed text-[var(--ink-muted)]">
                  {node.service_instructions}
                </p>
              )}
            </div>
          </div>
          {typeof resolvedNode.price === "number" && (
            <div className="border border-[var(--accent-yellow)] bg-[var(--surface-base)] px-4 py-2.5">
              <span className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                {isStaff
                  ? `Precio ${previewRole === "RESELLER" ? "Revendedor" : "Cliente"} · ${previewGrade}`
                  : userId && resolvedNode.price !== node.price
                    ? `Tu precio (${activeGrade})`
                    : "Precio base"}
              </span>
              <PriceTag
                priceUsd={resolvedNode.price}
                fixedLocalPrices={fixedLocalById[node.id]}
                currencyBaseUsdOverrides={p2pUsdOverrideById[node.id]}
                className="text-xl text-[var(--accent-yellow)]"
              />
            </div>
          )}
        </div>
      </section>

      {showDirectCheckout ? (
        <DirectCheckout
          node={resolvedNode}
          paymentMethods={paymentMethods}
          currencies={currencies}
          stockCount={stockCount}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          userId={userId}
          walletBalanceUsd={walletBalanceUsd}
          fixedLocalPrices={fixedLocalById[node.id]}
          currencyBaseUsdOverrides={p2pUsdOverrideById[node.id]}
        />
      ) : (
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {childrenNodes.map((child) => {
            const childPrice = priceUsdById[child.id] ?? child.price;
            return (
              <Link
                key={child.id}
                href={`/c/${child.slug}`}
                prefetch={true}
                className="group flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 transition-[border-color,transform] duration-150 hover:border-[var(--accent-primary)] active:scale-[0.99]"
              >
                <div className="space-y-2">
                  {child.image && (
                    <div className="relative h-36 w-full overflow-hidden border border-[var(--border-hairline)]">
                      <Image
                        src={child.image}
                        alt={child.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        unoptimized={!isNextImageOptimizable(child.image)}
                        className="object-cover"
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-[var(--accent-yellow)]">
                      {child.is_direct_to_info ? "COMPRA DIRECTA" : child.level_type}
                    </span>
                    {child.uses_stock_storage && (
                      <span className="inline-flex items-center gap-1 bg-[var(--accent-pink)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--ink-primary)]">
                        <Zap className="h-3 w-3" /> Stock
                      </span>
                    )}
                  </div>
                  <h2 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-yellow)]">
                    {child.name}
                  </h2>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                  {typeof childPrice === "number" ? (
                    <PriceTag
                      priceUsd={childPrice}
                      fixedLocalPrices={fixedLocalById[child.id]}
                      currencyBaseUsdOverrides={p2pUsdOverrideById[child.id]}
                      className="text-base text-[var(--accent-yellow)]"
                    />
                  ) : (
                    <span className="font-mono text-xs text-[var(--ink-muted)]">Seleccionar</span>
                  )}
                  <ArrowRight className="h-4 w-4 text-[var(--accent-primary)] transition-transform duration-150 group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </>
  );
}
