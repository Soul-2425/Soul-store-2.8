"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type ProviderRow = Database["public"]["Tables"]["api_providers"]["Row"];
type ProviderProdRow = Database["public"]["Tables"]["provider_products"]["Row"];

export default function AdminApisPage() {
  const [providers, setProviders] = useState<ProviderRow[]>([]);
  const [products, setProducts] = useState<ProviderProdRow[]>([]);
  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://sandbox.provider.local");

  const load = async () => {
    const supabase = createClient();
    const [{ data: p }, { data: pp }] = await Promise.all([
      supabase.from("api_providers").select("*").order("created_at", { ascending: false }),
      supabase.from("provider_products").select("*").limit(50),
    ]);
    if (p) setProviders(p);
    if (pp) setProducts(pp);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.from("api_providers").insert({
      name,
      base_url: baseUrl,
      api_key_secret_ref: "PENDING_PHASE_FINAL",
      adapter_code: "MOCK_SANDBOX",
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setName("");
    toast.success("Proveedor registrado en modo Sandbox");
    load();
  };

  const handleSync = async (providerId: string) => {
    const res = await fetch("/api/admin/providers/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerId }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Error sincronizando");
      return;
    }
    toast.success(`${data.syncedCount} productos sincronizados (Modo Sandbox)`);
    load();
  };

  const approveToCatalog = async (prod: ProviderProdRow) => {
    const supabase = createClient();
    const slug = `${prod.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;
    const { data: node, error } = await supabase
      .from("catalog_nodes")
      .insert({
        name: prod.name,
        slug,
        level_type: "INFO_FINAL",
        is_direct_to_info: true,
        price: Number(prod.provider_cost) * 1.25,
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
      .from("provider_products")
      .update({ is_approved_to_catalog: true, linked_catalog_node_id: node.id })
      .eq("id", prod.id);

    toast.success("Aprobado al catálogo y enviado al Laboratorio de Pruebas");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <span className="font-mono text-xs uppercase text-[var(--accent-pink)]">
          APIs de Recargas en Modo Sandbox (Bloqueadas hasta Fase Final)
        </span>
        <h1 className="font-[var(--font-display)] text-3xl font-bold">Centro de APIs</h1>
      </div>

      <form
        onSubmit={handleAddProvider}
        className="flex flex-wrap gap-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre del proveedor (ej. Proveedor 1)"
          className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        />
        <input
          required
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="URL Base"
          className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
        />
        <ActionButton type="submit" variant="tactile">
          Registrar Proveedor
        </ActionButton>
      </form>

      <div className="space-y-3">
        {providers.map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4"
          >
            <div>
              <p className="font-bold text-[var(--ink-primary)]">{p.name}</p>
              <p className="font-mono text-xs text-[var(--ink-muted)]">{p.base_url}</p>
            </div>
            <ActionButton variant="highlight" className="text-xs" onClick={() => handleSync(p.id)}>
              Sincronizar Catálogo (Sandbox)
            </ActionButton>
          </div>
        ))}
      </div>

      {products.length > 0 && (
        <div className="space-y-2 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
          <h2 className="font-[var(--font-display)] text-xl font-bold">Productos de Proveedores</h2>
          {products.map((prod) => (
            <div
              key={prod.id}
              className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3 text-xs"
            >
              <div>
                <p className="font-semibold text-[var(--ink-primary)]">{prod.name}</p>
                <p className="font-mono text-[var(--ink-muted)]">
                  SKU: {prod.external_product_id} · Costo: ${prod.provider_cost}
                </p>
              </div>
              <ActionButton
                variant={prod.is_approved_to_catalog ? "hairline" : "tactile"}
                disabled={prod.is_approved_to_catalog}
                className="text-xs"
                onClick={() => approveToCatalog(prod)}
              >
                {prod.is_approved_to_catalog ? "Aprobado" : "Aprobar para el Catálogo"}
              </ActionButton>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
