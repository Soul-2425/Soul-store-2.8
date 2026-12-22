import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/types/database.types";

export type SiteSettingsRow = Database["public"]["Tables"]["site_settings"]["Row"];
export type CurrencyRow = Database["public"]["Tables"]["currencies"]["Row"];
export type P2PConfigRow = Database["public"]["Tables"]["p2p_price_config"]["Row"];
export type OfficialLinkRow = Database["public"]["Tables"]["official_social_links"]["Row"];

export interface StoreBootstrapData {
  settings: SiteSettingsRow | null;
  currencies: CurrencyRow[];
  p2p: P2PConfigRow | null;
  socialLinks: OfficialLinkRow[];
  user: {
    id: string;
    email: string;
    displayName: string;
    baseRole: string;
    tierGrade: string;
  } | null;
}

export async function getStoreBootstrapData(): Promise<StoreBootstrapData> {
  try {
    const supabase = await createServerSupabaseClient();

    const [
      { data: settings },
      { data: currencies },
      { data: p2p },
      { data: socialLinks },
      {
        data: { user },
      },
    ] = await Promise.all([
      supabase.from("site_settings").select("*").limit(1).maybeSingle(),
      supabase.from("currencies").select("*").eq("is_active", true).order("is_default", { ascending: false }),
      supabase.from("p2p_price_config").select("*").eq("id", 1).maybeSingle(),
      supabase.from("official_social_links").select("*").eq("is_active", true).order("sort_order", { ascending: true }),
      supabase.auth.getUser(),
    ]);

    let userInfo: StoreBootstrapData["user"] = null;
    if (user) {
      const { data: profile } = await supabase
        .from("user_profiles")
        .select("display_name, base_role, tier_grade")
        .eq("user_id", user.id)
        .maybeSingle();

      userInfo = {
        id: user.id,
        email: user.email ?? "",
        displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Usuario",
        baseRole: profile?.base_role ?? "CUSTOMER",
        tierGrade: profile?.tier_grade ?? "GRADE_4",
      };
    }

    return {
      settings: settings ?? null,
      currencies: currencies ?? [],
      p2p: p2p ?? null,
      socialLinks: socialLinks ?? [],
      user: userInfo,
    };
  } catch {
    return {
      settings: null,
      currencies: [],
      p2p: null,
      socialLinks: [],
      user: null,
    };
  }
}
