"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, FolderPlus, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type CatalogNode = Database["public"]["Tables"]["catalog_nodes"]["Row"];

const STEP_LEVELS: Array<{
  levelType: CatalogNode["level_type"];
  singular: string;
  plural: string;
}> = [
  { levelType: "CATEGORY", singular: "Categoría Principal", plural: "Categorías" },
  { levelType: "SUBCATEGORY", singular: "Subcategoría", plural: "Subcategorías" },
  { levelType: "PRODUCT", singular: "Producto", plural: "Productos" },
  { levelType: "SUBPRODUCT", singular: "Subproducto", plural: "Subproductos" },
];

function makeSafeSlug(text: string, existingSlugs: Set<string>): string {
  const base = text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  let candidate = base || "categoria";
  if (existingSlugs.has(candidate)) {
    candidate = `${candidate}-${Date.now().toString().slice(-4)}-${Math.random().toString(36).slice(2, 5)}`;
  }
  return candidate;
}

export function CatalogLocationPicker({
  nodes,
  value,
  onChange,
  onNodeCreated,
  onNodeRenamed,
  excludeNodeId,
  allowRoot = false,
  defaultSource = "MANUAL",
  itemLabel = "este producto",
}: {
  nodes: CatalogNode[];
  value: string;
  onChange: (parentId: string) => void;
  onNodeCreated: (newNode: CatalogNode) => void;
  onNodeRenamed?: (updatedNode: CatalogNode) => void;
  excludeNodeId?: string | null;
  allowRoot?: boolean;
  defaultSource?: "MANUAL" | "API";
  itemLabel?: string;
}) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const excludedIds = useMemo(() => {
    const set = new Set<string>();
    if (!excludeNodeId) return set;
    set.add(excludeNodeId);
    let added = true;
    while (added) {
      added = false;
      for (const n of nodes) {
        if (n.parent_id && set.has(n.parent_id) && !set.has(n.id)) {
          set.add(n.id);
          added = true;
        }
      }
    }
    return set;
  }, [nodes, excludeNodeId]);

  const buildChainFromValue = (targetId: string): string[] => {
    if (!targetId) return [];
    const chain: string[] = [];
    let cur = byId.get(targetId);
    let guard = 0;
    while (cur && guard < 4) {
      chain.unshift(cur.id);
      cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
      guard++;
    }
    return chain;
  };

  const [chain, setChain] = useState<string[]>(() => buildChainFromValue(value));
  const [creatingStepIdx, setCreatingStepIdx] = useState<number | null>(null);
  const [newNodeName, setNewNodeName] = useState("");
  const [creating, setCreating] = useState(false);
  const [renamingNodeId, setRenamingNodeId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);
  const renamingLockRef = useRef(false);

  const handleQuickRename = async (nodeId: string, silentIfUnchanged = false) => {
    if (renamingLockRef.current) return;
    const trimmed = renameValue.trim();
    const currentName = byId.get(nodeId)?.name ?? "";
    if (!trimmed) {
      if (!silentIfUnchanged) toast.error("Escribe un nombre válido.");
      return;
    }
    if (trimmed === currentName) {
      setRenamingNodeId(null);
      setRenameValue("");
      return;
    }
    renamingLockRef.current = true;
    setRenaming(true);
    try {
      const supabase = createClient();
      const { data: updated, error } = await supabase
        .from("catalog_nodes")
        .update({ name: trimmed })
        .eq("id", nodeId)
        .select("*")
        .single();
      if (error || !updated) throw error ?? new Error("No se pudo renombrar");

      onNodeRenamed?.(updated);
      await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});
      setRenamingNodeId(null);
      setRenameValue("");
      toast.success(`Nombre actualizado a "${updated.name}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error renombrando");
    } finally {
      renamingLockRef.current = false;
      setRenaming(false);
    }
  };

  useEffect(() => {
    const derived = buildChainFromValue(value);
    setChain((prev) => {
      if (prev.length === derived.length && prev.every((id, i) => id === derived[i])) {
        return prev;
      }
      return derived;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, byId]);

  const containerNodes = useMemo(
    () =>
      nodes.filter((n) => {
        if (excludedIds.has(n.id)) return false;
        if (n.level_type === "INFO_FINAL") return false;
        if (n.level_type === "CATEGORY" || n.level_type === "SUBCATEGORY") return true;
        return !n.is_direct_to_info || n.price === null;
      }),
    [nodes, excludedIds]
  );

  const getOptionsForStep = (stepIdx: number): CatalogNode[] => {
    if (stepIdx === 0) {
      return containerNodes.filter(
        (n) => n.parent_id === null && n.level_type === "CATEGORY"
      );
    }
    const parentId = chain[stepIdx - 1];
    if (!parentId) return [];
    return containerNodes.filter((n) => n.parent_id === parentId);
  };

  const selectAtStep = (stepIdx: number, selectedId: string) => {
    setCreatingStepIdx(null);
    setNewNodeName("");
    const nextChain = chain.slice(0, stepIdx);
    if (selectedId) {
      nextChain.push(selectedId);
    }
    setChain(nextChain);
    onChange(nextChain[nextChain.length - 1] ?? "");
  };

  const handleQuickCreate = async (stepIdx: number) => {
    const trimmed = newNodeName.trim();
    if (!trimmed) {
      toast.error("Escribe un nombre primero.");
      return;
    }

    const parentId = stepIdx === 0 ? null : chain[stepIdx - 1] ?? null;
    if (stepIdx > 0 && !parentId) {
      toast.error("Selecciona primero el nivel anterior.");
      return;
    }

    const stepMeta = STEP_LEVELS[stepIdx];
    setCreating(true);
    try {
      const supabase = createClient();
      const existingSlugs = new Set(nodes.map((n) => n.slug));
      const slug = makeSafeSlug(trimmed, existingSlugs);

      const { data: created, error } = await supabase
        .from("catalog_nodes")
        .insert({
          name: trimmed,
          slug,
          parent_id: parentId,
          level_type: stepMeta.levelType,
          catalog_source: defaultSource,
          is_direct_to_info: false,
          uses_stock_storage: false,
          price: null,
        })
        .select("*")
        .single();

      if (error || !created) {
        throw error ?? new Error("No se pudo crear el nivel");
      }

      onNodeCreated(created);
      await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});

      const nextChain = [...chain.slice(0, stepIdx), created.id];
      setChain(nextChain);
      onChange(created.id);
      setCreatingStepIdx(null);
      setNewNodeName("");
      toast.success(`${stepMeta.singular} "${created.name}" creada y seleccionada`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error creando nivel");
    } finally {
      setCreating(false);
    }
  };

  const breadcrumbNames = chain
    .map((id) => byId.get(id)?.name)
    .filter((v): v is string => Boolean(v));

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-base)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
        <span className="font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
          Ubicación en el Catálogo (Categoría › Subcategoría › Producto › Subproducto)
        </span>
        {allowRoot && chain.length > 0 && (
          <button
            type="button"
            onClick={() => selectAtStep(0, "")}
            className="cursor-pointer font-mono text-[11px] text-[var(--ink-muted)] underline hover:text-[var(--accent-yellow)]"
          >
            Dejar como Categoría Principal (Raíz)
          </button>
        )}
      </div>

      {STEP_LEVELS.map((step, stepIdx) => {
        if (stepIdx > 0 && !chain[stepIdx - 1]) return null;

        const options = getOptionsForStep(stepIdx);
        const currentValue = chain[stepIdx] ?? "";
        const parentName = stepIdx > 0 ? byId.get(chain[stepIdx - 1])?.name : null;
        const isCreatingHere = creatingStepIdx === stepIdx;

        return (
          <div
            key={step.levelType}
            className="space-y-2.5 rounded-lg border border-white/10 bg-[var(--surface-elevated)] p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                {stepIdx === 0
                  ? allowRoot
                    ? "1. Categoría Principal (elige una existente o déjalo como raíz)"
                    : "1. Elige la Categoría Principal"
                  : `${stepIdx + 1}. ${step.plural} dentro de "${parentName}"`}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {currentValue && onNodeRenamed && (
                  <button
                    type="button"
                    onClick={() => {
                      const selectedNode = byId.get(currentValue);
                      if (!selectedNode) return;
                      if (renamingNodeId === currentValue) {
                        setRenamingNodeId(null);
                        setRenameValue("");
                      } else {
                        setCreatingStepIdx(null);
                        setRenamingNodeId(currentValue);
                        setRenameValue(selectedNode.name);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-white/5 px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--ink-primary)] transition-[border-color,color,transform] duration-150 hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)] active:scale-[0.98]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Renombrar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setRenamingNodeId(null);
                    setCreatingStepIdx(isCreatingHere ? null : stepIdx);
                    setNewNodeName("");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--accent-yellow)]/50 bg-[var(--accent-yellow)]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--accent-yellow)] transition-[background-color,transform] duration-150 hover:bg-[var(--accent-yellow)]/20 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)]"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>+ Crear {step.singular}</span>
                </button>
              </div>
            </div>

            {/* Opciones ya creadas visibles al instante en 1 clic */}
            <div className="flex flex-wrap gap-1.5">
              {stepIdx > 0 && (
                <button
                  type="button"
                  onClick={() => selectAtStep(stepIdx, "")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] ${
                    currentValue === ""
                      ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/20 text-[var(--accent-yellow)]"
                      : "border-white/15 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:border-white/30 hover:text-white"
                  }`}
                >
                  {currentValue === "" && <Check className="h-3.5 w-3.5" />}
                  <span>Dejar directo en &quot;{parentName}&quot;</span>
                </button>
              )}

              {stepIdx === 0 && allowRoot && (
                <button
                  type="button"
                  onClick={() => selectAtStep(0, "")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] ${
                    currentValue === ""
                      ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/20 text-[var(--accent-yellow)]"
                      : "border-white/15 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:border-white/30 hover:text-white"
                  }`}
                >
                  {currentValue === "" && <Check className="h-3.5 w-3.5" />}
                  <span>Categoría Principal (Raíz)</span>
                </button>
              )}

              {options.map((opt) => {
                const isSelected = currentValue === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => selectAtStep(stepIdx, opt.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] ${
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-white shadow-[0_0_12px_rgba(255,45,85,0.28)]"
                        : "border-white/15 bg-[var(--surface-base)] text-[var(--ink-primary)] hover:border-[var(--accent-yellow)]/60 hover:text-[var(--accent-yellow)]"
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />}
                    <span>{opt.name}</span>
                  </button>
                );
              })}

              {options.length === 0 && stepIdx === 0 && !allowRoot && (
                <span className="font-mono text-xs text-[var(--ink-muted)]">
                  No hay categorías todavía. Pulsa &quot;+ Crear Categoría Principal&quot;.
                </span>
              )}
            </div>

            {currentValue && renamingNodeId === currentValue && (
              <div className="space-y-2 rounded-lg border border-[var(--accent-yellow)]/50 bg-[var(--surface-base)] p-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={() => void handleQuickRename(currentValue, true)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleQuickRename(currentValue);
                      }
                    }}
                    placeholder={`Nuevo nombre para ${step.singular.toLowerCase()}`}
                    className="min-w-[180px] flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                  <ActionButton
                    variant="highlight"
                    disabled={renaming}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => void handleQuickRename(currentValue)}
                    className="px-3 py-1.5 text-xs"
                  >
                    <span>{renaming ? "Guardando..." : "Guardar nombre"}</span>
                  </ActionButton>
                </div>
                <p className="font-mono text-[10px] text-[var(--accent-yellow)]">
                  Se guarda al pulsar Enter, &quot;Guardar nombre&quot; o al salir del campo.
                </p>
              </div>
            )}

            {isCreatingHere && (
              <div className="space-y-2 rounded-lg border border-[var(--accent-yellow)]/50 bg-[var(--surface-base)] p-2.5">
                {options.length > 0 && (
                  <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                    Ya creadas aquí:{" "}
                    <span className="text-[var(--ink-primary)]">
                      {options.map((o) => o.name).join(", ")}
                    </span>{" "}
                    (puedes tocar cualquiera arriba o crear una nueva abajo)
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    autoFocus
                    value={newNodeName}
                    onChange={(e) => setNewNodeName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleQuickCreate(stepIdx);
                      }
                    }}
                    placeholder={`Escribe el nombre y pulsa "Crear y elegir" (ej. ${
                      stepIdx === 0 ? "Gaming" : stepIdx === 1 ? "Blood Strike" : "Diamantes"
                    })`}
                    className="min-w-[180px] flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                  <ActionButton
                    variant="highlight"
                    disabled={creating}
                    onClick={() => void handleQuickCreate(stepIdx)}
                    className="px-3 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{creating ? "Creando..." : "Crear y elegir"}</span>
                  </ActionButton>
                </div>
                {newNodeName.trim() && (
                  <p className="font-mono text-[11px] text-[var(--accent-yellow)]">
                    Pulsa Enter o el botón &quot;Crear y elegir&quot; para guardar &quot;{newNodeName.trim()}&quot; antes de continuar.
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Vista previa de la ruta final */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/10 bg-black/35 px-3 py-2 font-mono text-[11px]">
        <span className="text-[var(--ink-muted)]">Ruta final:</span>
        {breadcrumbNames.length > 0 ? (
          <>
            {breadcrumbNames.map((part, idx) => (
              <span key={`${part}-${idx}`} className="inline-flex items-center gap-1 text-[var(--accent-yellow)]">
                <span>{part}</span>
                <ChevronRight className="h-3 w-3 text-[var(--ink-muted)]" />
              </span>
            ))}
            <span className="font-bold text-white">{itemLabel}</span>
          </>
        ) : (
          <span className="text-[var(--accent-pink)]">
            {allowRoot
              ? `Categoría Principal en Portada (${itemLabel})`
              : "Sin categoría asignada (toca una categoría arriba o crea una nueva)"}
          </span>
        )}
      </div>
    </div>
  );
}
