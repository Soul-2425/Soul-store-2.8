"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";

export default function AdminStockPage() {
  const [nodes, setNodes] = useState<Array<{ id: string; name: string }>>([]);
  const [nodeId, setNodeId] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("catalog_nodes")
      .select("id, name")
      .eq("uses_stock_storage", true)
      .then(({ data }) => {
        if (data) {
          setNodes(data);
          if (data[0]) setNodeId(data[0].id);
        }
      });
  }, []);

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (!nodeId || items.length === 0) return;

    setSaving(true);
    try {
      const res = await fetch("/api/admin/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogNodeId: nodeId, items, notes: notes || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error cargando stock");
      setBulkText("");
      toast.success(`${data.inserted} ítems cifrados y agregados a la bodega`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <span className="font-mono text-xs uppercase text-[var(--accent-yellow)]">
          Cifrado AES-256-GCM en Servidor
        </span>
        <h1 className="font-[var(--font-display)] text-3xl font-bold">
          Stock y Almacenamiento Digital
        </h1>
      </div>

      <form
        onSubmit={handleAddStock}
        className="max-w-2xl space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6"
      >
        <label className="block space-y-1">
          <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
            Producto Vinculado (uses_stock_storage = true)
          </span>
          <select
            value={nodeId}
            onChange={(e) => setNodeId(e.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
          >
            {nodes.length > 0 ? (
              nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))
            ) : (
              <option value="">Activa uses_stock_storage en /admin/catalogo</option>
            )}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
            Códigos / Cuentas (1 por línea)
          </span>
          <textarea
            required
            rows={6}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder="PIN-XXXX-YYYY-0001&#10;PIN-XXXX-YYYY-0002"
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
          />
        </label>

        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notas internas de lote (opcional)"
          className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        />

        <ActionButton type="submit" variant="tactile" disabled={saving || !nodeId}>
          {saving ? "Cifrando y guardando..." : "Cargar Stock Cifrado"}
        </ActionButton>
      </form>
    </div>
  );
}
