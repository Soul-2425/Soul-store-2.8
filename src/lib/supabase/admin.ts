import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";

const safeWsTransport =
  typeof WebSocket !== "undefined"
    ? WebSocket
    : (class {} as unknown as typeof WebSocket);

let cachedAdminClient: SupabaseClient<Database> | null = null;
let cachedAdminKey: string | null = null;
let cachedPublicClient: SupabaseClient<Database> | null = null;

function sanitizeEnvValue(raw: string | undefined, keyName?: string): string {
  if (!raw) return "";
  let v = raw.trim();
  if (keyName) {
    const prefix = `${keyName}=`;
    if (v.toUpperCase().startsWith(prefix.toUpperCase())) {
      v = v.slice(prefix.length).trim();
    }
  }
  v = v.replace(/^['"]+|['"]+$/g, "").trim();
  return v;
}

export function createAdminSupabaseClient(): SupabaseClient<Database> {
  const url = sanitizeEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL");
  const serviceRoleKey = sanitizeEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    "SUPABASE_SERVICE_ROLE_KEY"
  );

  if (!url || !serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY no está configurada en el entorno del servidor."
    );
  }

  if (cachedAdminClient && cachedAdminKey === serviceRoleKey) {
    return cachedAdminClient;
  }

  cachedAdminClient = createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    realtime: {
      transport: safeWsTransport,
    },
  });
  cachedAdminKey = serviceRoleKey;

  return cachedAdminClient;
}

export function createPublicSupabaseClient(): SupabaseClient<Database> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Faltan variables NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  if (cachedPublicClient) {
    return cachedPublicClient;
  }

  cachedPublicClient = createClient<Database>(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    realtime: {
      transport: safeWsTransport,
    },
  });

  return cachedPublicClient;
}

export function hasAdminServiceRole(): boolean {
  const url = sanitizeEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL");
  const key = sanitizeEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    "SUPABASE_SERVICE_ROLE_KEY"
  );
  return Boolean(url && key);
}
