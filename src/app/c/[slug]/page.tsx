import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, Zap } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { PriceTag } from "@/components/catalog/price-tag";
import { DirectCheckout } from "@/components/catalog/direct-checkout";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: node } = await supabase
    .from("catalog_nodes")
    .select("name, seo_title, seo_description, seo_keywords, og_image")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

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
  const supabase = await createServerSupabaseClient();

  const { data: node } = await supabase
    .from("catalog_nodes")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!node) notFound();

  const [{ data: children }, { data: paymentMethods }, { data: currencies }, { data: { user } }] =
    await Promise.all([
      supabase
        .from("catalog_nodes")
        .select("*")
        .eq("parent_id", node.id)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase.from("payment_methods").select("*").eq("is_active", true),
      supabase.from("currencies").select("*").eq("is_active", true),
      supabase.auth.getUser(),
    ]);

  let stockCount: number | null = null;
  if (node.uses_stock_storage) {
    const { count } = await supabase
      .from("stock_items")
      .select("id", { count: "exact", head: true })
      .eq("catalog_node_id", node.id)
      .eq("status", "AVAILABLE");
    stockCount = count ?? 0;
  }

  let walletBalanceUsd = 0;
  let userDisplayName = "";
  if (user) {
    const [{ data: w }, { data: prof }] = await Promise.all([
      supabase
        .from("wallet_balances")
        .select("balance_usd")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("user_profiles")
        .select("display_name")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    walletBalanceUsd = Number(w?.balance_usd ?? 0);
    userDisplayName =
      prof?.display_name ||
      (typeof user.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : "") ||
      user.email?.split("@")[0] ||
      "Cliente";
  }

  const showDirectCheckout =
    node.is_direct_to_info || node.level_type === "INFO_FINAL" || (children ?? []).length === 0;

  // Respaldo para productos API: si required_fields o price quedaron vacíos en catalog_nodes,
  // heredar los requisitos y costo base configurados desde provider_products (ej. Hexz Recargas)
  let resolvedNode = node;
  const hasFields = Array.isArray(node.required_fields) && node.required_fields.length > 0;
  if (
    showDirectCheckout &&
    node.provider_id &&
    node.external_provider_sku &&
    (!hasFields || typeof node.price !== "number")
  ) {
    const { data: provProd } = await supabase
      .from("provider_products")
      .select("required_fields, provider_cost")
      .eq("provider_id", node.provider_id)
      .eq("external_product_id", node.external_provider_sku)
      .maybeSingle();

    if (provProd) {
      resolvedNode = {
        ...node,
        required_fields: hasFields ? node.required_fields : provProd.required_fields,
        price: typeof node.price === "number" ? node.price : Number(provProd.provider_cost),
      };
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--accent-yellow)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Volver al catálogo</span>
        </Link>
        <span className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1 font-mono text-[11px] uppercase text-[var(--accent-pink)]">
          {node.level_type}
        </span>
      </div>

      <section className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            {node.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={node.image}
                alt={node.name}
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
                Precio base
              </span>
              <PriceTag
                priceUsd={resolvedNode.price}
                className="text-xl text-[var(--accent-yellow)]"
              />
            </div>
          )}
        </div>
      </section>

      {showDirectCheckout ? (
        <DirectCheckout
          node={resolvedNode}
          paymentMethods={paymentMethods ?? []}
          currencies={currencies ?? []}
          stockCount={stockCount}
          userEmail={user?.email ?? ""}
          userDisplayName={userDisplayName}
          userId={user?.id ?? null}
          walletBalanceUsd={walletBalanceUsd}
        />
      ) : (
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(children ?? []).map((child) => (
            <Link
              key={child.id}
              href={`/c/${child.slug}`}
              className="group flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 hover:border-[var(--accent-primary)]"
            >
              <div className="space-y-2">
                {child.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={child.image}
                    alt={child.name}
                    className="h-36 w-full border border-[var(--border-hairline)] object-cover"
                  />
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
                {typeof child.price === "number" ? (
                  <PriceTag priceUsd={child.price} className="text-base text-[var(--accent-yellow)]" />
                ) : (
                  <span className="font-mono text-xs text-[var(--ink-muted)]">Seleccionar</span>
                )}
                <ArrowRight className="h-4 w-4 text-[var(--accent-primary)] transition-transform duration-150 group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </section>
      )}

      {node.after_content && (
        <article className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 text-sm leading-relaxed text-[var(--ink-muted)]">
          {node.after_content}
        </article>
      )}
    </main>
  );
}
