import { cache } from "react";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createAdminSupabaseClient,
  createPublicSupabaseClient,
  hasAdminServiceRole,
} from "@/lib/supabase/admin";
import type { Database } from "@/lib/types/database.types";

export type SiteSettingsRow = Database["public"]["Tables"]["site_settings"]["Row"];
export type CurrencyRow = Database["public"]["Tables"]["currencies"]["Row"];
export type P2PConfigRow = Database["public"]["Tables"]["p2p_price_config"]["Row"];
export type OfficialLinkRow = Database["public"]["Tables"]["official_social_links"]["Row"];
export type CatalogNodeRow = Database["public"]["Tables"]["catalog_nodes"]["Row"];
export type PaymentMethodRow = Database["public"]["Tables"]["payment_methods"]["Row"];

export interface PublicStoreBootstrap {
  settings: SiteSettingsRow | null;
  currencies: CurrencyRow[];
  p2p: P2PConfigRow | null;
  socialLinks: OfficialLinkRow[];
  casinoPublico: boolean;
}

export interface StoreBootstrapData extends PublicStoreBootstrap {
  user: {
    id: string;
    email: string;
    displayName: string;
    baseRole: string;
    tierGrade: string;
    soulBitsCents: number;
    soulBitsBonoCents: number;
    soulCoinsUsd: number;
  } | null;
}

const fetchPublicStoreBootstrapCached = unstable_cache(
  async (): Promise<PublicStoreBootstrap> => {
    const pub = createPublicSupabaseClient();
    const [
      { data: settings },
      { data: currencies },
      { data: p2p },
      { data: socialLinks },
      { data: casinoCfg },
    ] = await Promise.all([
      pub.from("site_settings").select("*").limit(1).maybeSingle(),
      pub
        .from("currencies")
        .select("*")
        .eq("is_active", true)
        .order("is_default", { ascending: false }),
      pub.from("p2p_price_config").select("*").eq("id", 1).maybeSingle(),
      pub
        .from("official_social_links")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      pub
        .from("config_economia")
        .select("valor_entero")
        .eq("clave", "casino_publico")
        .maybeSingle(),
    ]);

    return {
      settings: settings ?? null,
      currencies: currencies ?? [],
      p2p: p2p ?? null,
      socialLinks: socialLinks ?? [],
      casinoPublico: (casinoCfg?.valor_entero ?? 0) === 1,
    };
  },
  ["store-public-bootstrap-v1"],
  { revalidate: 20, tags: ["store-public"] }
);

export const getPublicStoreBootstrap = cache(async (): Promise<PublicStoreBootstrap> => {
  try {
    return await fetchPublicStoreBootstrapCached();
  } catch {
    return {
      settings: null,
      currencies: [],
      p2p: null,
      socialLinks: [],
      casinoPublico: false,
    };
  }
});

const fetchRootCatalogNodesCached = unstable_cache(
  async (): Promise<CatalogNodeRow[]> => {
    const pub = createPublicSupabaseClient();
    const { data } = await pub
      .from("catalog_nodes")
      .select("*")
      .is("parent_id", null)
      .eq("level_type", "CATEGORY")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    return data ?? [];
  },
  ["catalog-root-nodes-v2"],
  { revalidate: 20, tags: ["catalog-public"] }
);

export const getRootCatalogNodes = cache(async (): Promise<CatalogNodeRow[]> => {
  try {
    return await fetchRootCatalogNodesCached();
  } catch {
    return [];
  }
});

const fetchActivePaymentMethodsCached = unstable_cache(
  async (): Promise<PaymentMethodRow[]> => {
    const pub = createPublicSupabaseClient();
    const { data } = await pub
      .from("payment_methods")
      .select("*")
      .eq("is_active", true);
    return data ?? [];
  },
  ["active-payment-methods-v1"],
  { revalidate: 20, tags: ["store-public"] }
);

export const getActivePaymentMethods = cache(async (): Promise<PaymentMethodRow[]> => {
  try {
    return await fetchActivePaymentMethodsCached();
  } catch {
    return [];
  }
});

const fetchCatalogNodeBySlugCached = unstable_cache(
  async (
    slug: string
  ): Promise<{
    node: CatalogNodeRow | null;
    parent: { id: string; name: string; slug: string } | null;
    children: CatalogNodeRow[];
  }> => {
    const pub = createPublicSupabaseClient();
    const { data: node } = await pub
      .from("catalog_nodes")
      .select("*")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    if (!node) {
      return { node: null, parent: null, children: [] };
    }

    const [{ data: children }, parentRes] = await Promise.all([
      pub
        .from("catalog_nodes")
        .select("*")
        .eq("parent_id", node.id)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      node.parent_id
        ? pub
            .from("catalog_nodes")
            .select("id, name, slug")
            .eq("id", node.parent_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    let resolvedNode = node;
    const showDirectCheckout =
      node.is_direct_to_info || node.level_type === "INFO_FINAL" || (children ?? []).length === 0;
    const hasFields = Array.isArray(node.required_fields) && node.required_fields.length > 0;

    if (
      showDirectCheckout &&
      node.provider_id &&
      node.external_provider_sku &&
      (!hasFields || typeof node.price !== "number") &&
      hasAdminServiceRole()
    ) {
      const admin = createAdminSupabaseClient();
      const { data: provProd } = await admin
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

    return {
      node: resolvedNode,
      parent: parentRes.data ?? null,
      children: children ?? [],
    };
  },
  ["catalog-node-by-slug-v2"],
  { revalidate: 20, tags: ["catalog-public"] }
);

export const getCatalogNodeBundleBySlug = cache(async (slug: string) => {
  return fetchCatalogNodeBySlugCached(slug);
});

const getCurrentUserBootstrap = cache(async (): Promise<StoreBootstrapData["user"]> => {
  try {
    const cookieStore = await cookies();
    const hasSupabaseCookie = cookieStore
      .getAll()
      .some((c) => c.name.startsWith("sb-"));

    if (!hasSupabaseCookie) {
      return null;
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const [{ data: profile }, { data: wallet }] = await Promise.all([
      supabase
        .from("user_profiles")
        .select("display_name, base_role, tier_grade, soul_bits, soul_bits_bono")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("wallet_balances")
        .select("balance_usd")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    return {
      id: user.id,
      email: user.email ?? "",
      displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Usuario",
      baseRole: profile?.base_role ?? "CUSTOMER",
      tierGrade: profile?.tier_grade ?? "GRADE_4",
      soulBitsCents: profile?.soul_bits ?? 0,
      soulBitsBonoCents: profile?.soul_bits_bono ?? 0,
      soulCoinsUsd: Number(wallet?.balance_usd ?? 0),
    };
  } catch {
    return null;
  }
});

export const getStoreBootstrapData = cache(async (): Promise<StoreBootstrapData> => {
  const [publicData, user] = await Promise.all([
    getPublicStoreBootstrap(),
    getCurrentUserBootstrap(),
  ]);

  return {
    ...publicData,
    user,
  };
});
