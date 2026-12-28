import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { PricingGrade, PricingRole } from "@/lib/pricing/engine";
import {
  getActivePaymentMethods,
  getCatalogNodeBundleBySlug,
  getStoreBootstrapData,
} from "@/lib/data/store-bootstrap";
import { SpecialWarningModal } from "@/components/catalog/special-warning-modal";
import { CatalogViewClient } from "@/components/catalog/catalog-view-client";
import type { Database } from "@/lib/types/database.types";

type TierRule = Database["public"]["Tables"]["tier_price_rules"]["Row"];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { node } = await getCatalogNodeBundleBySlug(slug);

  if (!node) return { title: "No encontrado" };

  return {
    title: node.seo_title || node.name,
    description: node.seo_description || `Compra ${node.name} en Soul store v2.8`,
    keywords: node.seo_keywords || undefined,
    openGraph: node.og_image ? { images: [node.og_image] } : undefined,
  };
}

export default async function CatalogNodePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [{ node, parent, children }, bootstrap, paymentMethods] = await Promise.all([
    getCatalogNodeBundleBySlug(slug),
    getStoreBootstrapData(),
    getActivePaymentMethods(),
  ]);

  if (!node) notFound();

  const user = bootstrap.user;
  const isStaff = Boolean(user && ["SUPER_ADMIN", "MODERATOR"].includes(user.baseRole));
  const initialRole: PricingRole = user?.baseRole === "RESELLER" ? "RESELLER" : "CUSTOMER";
  const initialGrade: PricingGrade = (user?.tierGrade as PricingGrade) ?? "GRADE_4";

  const showDirectCheckout =
    children.length === 0 &&
    (node.is_direct_to_info || node.level_type === "INFO_FINAL" || typeof node.price === "number");

  let stockCount: number | null = null;
  let tierRules: TierRule[] = [];

  const targetIds = showDirectCheckout ? [node.id] : [node.id, ...children.map((c) => c.id)];

  let rulesLoadedFromAdmin = false;

  if (hasAdminServiceRole()) {
    const admin = createAdminSupabaseClient();

    const [stockRes, rulesRes] = await Promise.all([
      node.uses_stock_storage
        ? admin
            .from("stock_items")
            .select("id", { count: "exact", head: true })
            .eq("catalog_node_id", node.id)
            .eq("status", "AVAILABLE")
        : Promise.resolve({ count: null }),
      targetIds.length > 0
        ? isStaff
          ? admin.from("tier_price_rules").select("*").in("catalog_node_id", targetIds)
          : admin
              .from("tier_price_rules")
              .select("*")
              .in("catalog_node_id", targetIds)
              .eq("target_role", initialRole)
              .eq("target_grade", initialGrade)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (node.uses_stock_storage) {
      stockCount = stockRes.count ?? 0;
    }
    if (!("error" in rulesRes && rulesRes.error)) {
      tierRules = rulesRes.data ?? [];
      rulesLoadedFromAdmin = true;
    }
  }

  if (!rulesLoadedFromAdmin && user && targetIds.length > 0) {
    // Respaldo con sesión autenticada si SUPABASE_SERVICE_ROLE_KEY falta o devuelve error
    const supabase = await createServerSupabaseClient();
    const { data: fallbackRules } = isStaff
      ? await supabase.from("tier_price_rules").select("*").in("catalog_node_id", targetIds)
      : await supabase
          .from("tier_price_rules")
          .select("*")
          .in("catalog_node_id", targetIds)
          .eq("target_role", initialRole)
          .eq("target_grade", initialGrade);
    tierRules = fallbackRules ?? [];
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
      {node.warning_enabled && node.warning_message?.trim() && (
        <SpecialWarningModal
          title={node.warning_title}
          message={node.warning_message}
          nodeName={node.name}
        />
      )}

      <CatalogViewClient
        node={node}
        parent={parent}
        childrenNodes={children}
        showDirectCheckout={showDirectCheckout}
        paymentMethods={paymentMethods}
        currencies={bootstrap.currencies}
        stockCount={stockCount}
        userEmail={user?.email ?? ""}
        userDisplayName={user?.displayName ?? ""}
        userId={user?.id ?? null}
        walletBalanceUsd={user?.soulCoinsUsd ?? 0}
        isStaff={isStaff}
        initialRole={initialRole}
        initialGrade={initialGrade}
        tierRules={tierRules}
      />

      {node.after_content && (
        <article className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 text-sm leading-relaxed text-[var(--ink-muted)]">
          {node.after_content}
        </article>
      )}
    </main>
  );
}
