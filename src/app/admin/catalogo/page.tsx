"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  GripVertical,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import {
  RequiredFieldsBuilder,
  normalizeStoredFields,
  serializeFieldsForDb,
  type ServiceRequiredField,
} from "@/components/admin/required-fields-builder";
import { CatalogLocationPicker } from "@/components/admin/catalog-location-picker";
import type { Database } from "@/lib/types/database.types";

type CatalogNode = Database["public"]["Tables"]["catalog_nodes"]["Row"];

const LEVEL_NEXT: Record<string, CatalogNode["level_type"]> = {
  ROOT: "CATEGORY",
  CATEGORY: "SUBCATEGORY",
  SUBCATEGORY: "PRODUCT",
  PRODUCT: "SUBPRODUCT",
  SUBPRODUCT: "INFO_FINAL",
  INFO_FINAL: "INFO_FINAL",
};

const LEVEL_LABELS: Record<CatalogNode["level_type"], string> = {
  CATEGORY: "Categoría",
  SUBCATEGORY: "Subcategoría",
  PRODUCT: "Producto",
  SUBPRODUCT: "Subproducto",
  INFO_FINAL: "Información / Compra",
};

interface InlineChildDraft {
  tempId: string;
  name: string;
  hasMoreSublevels: boolean;
  price: string;
  usesStock: boolean;
  imageFile: File | null;
  requiredFields: ServiceRequiredField[];
  children: InlineChildDraft[];
}

function createEmptyChildDraft(): InlineChildDraft {
  return {
    tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: "",
    hasMoreSublevels: false,
    price: "",
    usesStock: false,
    imageFile: null,
    requiredFields: [],
    children: [],
  };
}

function updateDraftById(
  list: InlineChildDraft[],
  targetId: string,
  updater: (draft: InlineChildDraft) => InlineChildDraft
): InlineChildDraft[] {
  return list.map((item) => {
    if (item.tempId === targetId) return updater(item);
    if (item.children.length > 0) {
      return { ...item, children: updateDraftById(item.children, targetId, updater) };
    }
    return item;
  });
}

function removeDraftById(list: InlineChildDraft[], targetId: string): InlineChildDraft[] {
  return list
    .filter((item) => item.tempId !== targetId)
    .map((item) =>
      item.children.length > 0
        ? { ...item, children: removeDraftById(item.children, targetId) }
        : item
    );
}

function makeSlug(text: string, existingSlugs: Set<string>): string {
  const base = text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  let candidate = base || "item";
  if (existingSlugs.has(candidate)) {
    candidate = `${candidate}-${Date.now().toString().slice(-4)}-${Math.random().toString(36).slice(2, 5)}`;
  }
  existingSlugs.add(candidate);
  return candidate;
}

function DraftChildrenList({
  drafts,
  levelType,
  parentName,
  onUpdate,
  onRemove,
  onAddSibling,
}: {
  drafts: InlineChildDraft[];
  levelType: CatalogNode["level_type"];
  parentName: string;
  onUpdate: (targetId: string, updater: (d: InlineChildDraft) => InlineChildDraft) => void;
  onRemove: (targetId: string) => void;
  onAddSibling: () => void;
}) {
  const label = LEVEL_LABELS[levelType];
  const nextLevel = LEVEL_NEXT[levelType];
  const isForcedFinal = false;

  return (
    <div className="space-y-3 border border-[var(--accent-yellow)]/70 bg-[var(--surface-base)] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
        <span className="font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
          {label}s dentro de {parentName}
        </span>
        <ActionButton variant="hairline" className="px-2.5 py-1 text-xs" onClick={onAddSibling}>
          <Plus className="h-3.5 w-3.5" />
          <span>Agregar otro</span>
        </ActionButton>
      </div>

      {drafts.length === 0 ? (
        <p className="font-mono text-xs text-[var(--ink-muted)]">
          Pulsa &quot;Agregar otro&quot; para añadir un {label.toLowerCase()}.
        </p>
      ) : (
        <div className="space-y-3">
          {drafts.map((child, idx) => {
            const showNestedChildren = !isForcedFinal && child.hasMoreSublevels;
            return (
              <div
                key={child.tempId}
                className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase text-[var(--accent-pink)]">
                    {label} #{idx + 1}
                  </span>
                  <button
                    type="button"
                    aria-label="Quitar subnivel"
                    onClick={() => onRemove(child.tempId)}
                    className="cursor-pointer text-[var(--ink-muted)] hover:text-[var(--accent-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={child.name}
                    onChange={(e) =>
                      onUpdate(child.tempId, (d) => ({ ...d, name: e.target.value }))
                    }
                    placeholder={`Nombre de ${label.toLowerCase()}`}
                    className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />

                  <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-muted)] hover:border-[var(--accent-yellow)] hover:text-[var(--ink-primary)]">
                    <ImagePlus className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
                    <span className="truncate">
                      {child.imageFile ? child.imageFile.name : "Imagen (opcional)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        onUpdate(child.tempId, (d) => ({ ...d, imageFile: f }));
                      }}
                    />
                  </label>
                </div>

                <div className="space-y-2.5 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
                  <span className="block text-xs font-semibold text-[var(--ink-primary)]">
                    ¿Se deriva en {LEVEL_LABELS[nextLevel]}s / opciones internas?
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <ActionButton
                      variant={child.hasMoreSublevels ? "highlight" : "hairline"}
                      className="py-1.5 text-xs"
                      onClick={() =>
                        onUpdate(child.tempId, (d) => ({
                          ...d,
                          hasMoreSublevels: true,
                          children:
                            d.children.length === 0 ? [createEmptyChildDraft()] : d.children,
                        }))
                      }
                    >
                      Sí, tendrá {LEVEL_LABELS[nextLevel]}s
                    </ActionButton>
                    <ActionButton
                      variant={!child.hasMoreSublevels ? "tactile" : "hairline"}
                      className="py-1.5 text-xs"
                      onClick={() =>
                        onUpdate(child.tempId, (d) => ({
                          ...d,
                          hasMoreSublevels: false,
                        }))
                      }
                    >
                      No, poner precio aquí
                    </ActionButton>
                  </div>
                </div>

                {!showNestedChildren && (
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={child.price}
                      onChange={(e) =>
                        onUpdate(child.tempId, (d) => ({ ...d, price: e.target.value }))
                      }
                      placeholder="Precio USD"
                      className="w-40 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[var(--ink-primary)]"
                    />
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                      <input
                        type="checkbox"
                        checked={child.usesStock}
                        onChange={(e) =>
                          onUpdate(child.tempId, (d) => ({ ...d, usesStock: e.target.checked }))
                        }
                      />
                      <span>Stock Auto</span>
                    </label>
                  </div>
                )}

                {/* Personalización de campos pedidos al cliente cuando NO tiene más subniveles */}
                {!showNestedChildren && (
                  <RequiredFieldsBuilder
                    fields={child.requiredFields}
                    onChange={(next) =>
                      onUpdate(child.tempId, (d) => ({ ...d, requiredFields: next }))
                    }
                  />
                )}

                {showNestedChildren && (
                  <div className="pt-1">
                    <DraftChildrenList
                      drafts={child.children}
                      levelType={nextLevel}
                      parentName={child.name.trim() || label}
                      onUpdate={onUpdate}
                      onRemove={onRemove}
                      onAddSibling={() =>
                        onUpdate(child.tempId, (d) => ({
                          ...d,
                          children: [...d.children, createEmptyChildDraft()],
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminCatalogoPage() {
  const [nodes, setNodes] = useState<CatalogNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<"ALL" | "MANUAL" | "API">("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<CatalogNode | null>(null);
  const [parentNode, setParentNode] = useState<CatalogNode | null>(null);
  const [selectedParentId, setSelectedParentId] = useState<string>("");
  const [name, setName] = useState("");
  const [hasSublevels, setHasSublevels] = useState<boolean>(false);
  const [price, setPrice] = useState("");
  const [usesStock, setUsesStock] = useState(false);
  const [requiredFields, setRequiredFields] = useState<ServiceRequiredField[]>([]);
  const [instructions, setInstructions] = useState("");
  const [seoDesc, setSeoDesc] = useState("");
  const [warningEnabled, setWarningEnabled] = useState(false);
  const [warningTitle, setWarningTitle] = useState("");
  const [warningMessage, setWarningMessage] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [childDrafts, setChildDrafts] = useState<InlineChildDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const loadNodes = async () => {
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from("catalog_nodes")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    setNodes(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadNodes();
  }, []);

  const openCreator = (parent: CatalogNode | null = null) => {
    setEditingNode(null);
    setParentNode(parent);
    setSelectedParentId(parent?.id ?? "");
    setName("");
    setHasSublevels(parent === null || parent.level_type === "CATEGORY");
    setPrice("");
    setUsesStock(false);
    setRequiredFields([]);
    setInstructions("");
    setSeoDesc("");
    setWarningEnabled(false);
    setWarningTitle("");
    setWarningMessage("");
    setImageFile(null);
    setImagePreview(null);
    setChildDrafts([]);
    setModalOpen(true);
  };

  const openEditor = (node: CatalogNode) => {
    setEditingNode(node);
    setParentNode(nodes.find((n) => n.id === node.parent_id) ?? null);
    setSelectedParentId(node.parent_id ?? "");
    setName(node.name);
    setHasSublevels(!node.is_direct_to_info && node.level_type !== "INFO_FINAL");
    setPrice(typeof node.price === "number" ? String(node.price) : "");
    setUsesStock(Boolean(node.uses_stock_storage));
    setRequiredFields(normalizeStoredFields(node.required_fields));
    setInstructions(node.service_instructions ?? "");
    setSeoDesc(node.seo_description ?? "");
    setWarningEnabled(Boolean(node.warning_enabled));
    setWarningTitle(node.warning_title ?? "");
    setWarningMessage(node.warning_message ?? "");
    setImageFile(null);
    setImagePreview(node.image ?? null);
    setChildDrafts([]);
    setModalOpen(true);
  };

  const selectedParentObj = useMemo(
    () => (selectedParentId ? nodes.find((n) => n.id === selectedParentId) ?? null : null),
    [nodes, selectedParentId]
  );

  const activeLevel: CatalogNode["level_type"] = editingNode
    ? editingNode.level_type
    : selectedParentObj
      ? LEVEL_NEXT[selectedParentObj.level_type]
      : "CATEGORY";
  const nextChildLevel = LEVEL_NEXT[activeLevel];
  const forcedFinal = false;
  const showPriceStep = !hasSublevels;
  const isEditingFinalProduct = Boolean(
    editingNode && (editingNode.is_direct_to_info || editingNode.level_type === "INFO_FINAL")
  );
  const allowRootLocation = !isEditingFinalProduct && (!parentNode || editingNode?.level_type === "CATEGORY");

  const uploadImage = async (file: File): Promise<string> => {
    const supabase = createClient();
    const ext = file.name.split(".").pop() || "png";
    const filePath = `nodes/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from("catalog")
      .upload(filePath, file, { upsert: false });
    if (error) throw new Error(`Error subiendo imagen: ${error.message}`);
    const { data } = supabase.storage.from("catalog").getPublicUrl(filePath);
    return data.publicUrl;
  };

  const insertDraftTree = async (
    supabase: ReturnType<typeof createClient>,
    parentId: string,
    childLevel: CatalogNode["level_type"],
    drafts: InlineChildDraft[],
    existingSlugs: Set<string>,
    sourceSection: "MANUAL" | "API"
  ): Promise<number> => {
    let insertedCount = 0;

    for (const draft of drafts) {
      if (!draft.name.trim()) continue;
      const childImg = draft.imageFile ? await uploadImage(draft.imageFile) : null;
      const isFinal = !draft.hasMoreSublevels;
      const serializedFields = isFinal ? serializeFieldsForDb(draft.requiredFields) : [];

      const { data: created, error } = await supabase
        .from("catalog_nodes")
        .insert({
          name: draft.name.trim(),
          slug: makeSlug(draft.name, existingSlugs),
          parent_id: parentId,
          level_type: childLevel,
          catalog_source: sourceSection,
          image: childImg,
          is_direct_to_info: isFinal,
          uses_stock_storage: isFinal ? draft.usesStock : false,
          price: isFinal && draft.price.trim() !== "" ? Number(draft.price) : null,
          required_fields: serializedFields as unknown as Database["public"]["Tables"]["catalog_nodes"]["Insert"]["required_fields"],
        })
        .select("id")
        .single();

      if (error || !created) throw error ?? new Error("Error guardando subnivel");
      insertedCount += 1;

      if (!isFinal && draft.children.length > 0) {
        insertedCount += await insertDraftTree(
          supabase,
          created.id,
          LEVEL_NEXT[childLevel],
          draft.children,
          existingSlugs,
          sourceSection
        );
      }
    }

    return insertedCount;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Ingresa un nombre.");
      return;
    }

    const isFinalPurchase = !hasSublevels;
    setSaving(true);

    try {
      const supabase = createClient();
      const existingSlugs = new Set(nodes.map((n) => n.slug));

      let imageUrl: string | null = editingNode?.image ?? null;
      if (imageFile) imageUrl = await uploadImage(imageFile);

      const parsedPrice = price.trim() !== "" ? Number(price) : null;
      const serializedFields = serializeFieldsForDb(requiredFields);
      let savedParentId: string;

      const effectiveSource: "MANUAL" | "API" =
        editingNode?.catalog_source === "API"
          ? "API"
          : editingNode?.catalog_source === "MANUAL"
            ? "MANUAL"
            : activeSection === "API"
              ? "API"
              : "MANUAL";
      const effectiveParentId = selectedParentId || null;

      if (!allowRootLocation && !effectiveParentId) {
        toast.error("Selecciona o crea una Categoría Principal para ubicar este producto.");
        setSaving(false);
        return;
      }

      const resolvedLevelType: CatalogNode["level_type"] = !effectiveParentId
        ? "CATEGORY"
        : isFinalPurchase
          ? "INFO_FINAL"
          : selectedParentObj
            ? LEVEL_NEXT[selectedParentObj.level_type]
            : activeLevel;

      if (editingNode) {
        const { error } = await supabase
          .from("catalog_nodes")
          .update({
            name: name.trim(),
            parent_id: effectiveParentId,
            level_type: resolvedLevelType,
            catalog_source: effectiveSource,
            image: imageUrl,
            is_direct_to_info: isFinalPurchase,
            uses_stock_storage: isFinalPurchase ? usesStock : false,
            price: parsedPrice,
            required_fields: serializedFields as unknown as Database["public"]["Tables"]["catalog_nodes"]["Update"]["required_fields"],
            service_instructions: isFinalPurchase && instructions.trim() ? instructions.trim() : null,
            seo_description: seoDesc.trim() || null,
            warning_enabled: warningEnabled,
            warning_title: warningEnabled && warningTitle.trim() ? warningTitle.trim() : null,
            warning_message: warningEnabled && warningMessage.trim() ? warningMessage.trim() : null,
          })
          .eq("id", editingNode.id);

        if (error) throw error;
        savedParentId = editingNode.id;
      } else {
        const { data: created, error } = await supabase
          .from("catalog_nodes")
          .insert({
            name: name.trim(),
            slug: makeSlug(name, existingSlugs),
            parent_id: effectiveParentId,
            level_type: resolvedLevelType,
            catalog_source: effectiveSource,
            image: imageUrl,
            is_direct_to_info: isFinalPurchase,
            uses_stock_storage: isFinalPurchase ? usesStock : false,
            price: parsedPrice,
            required_fields: serializedFields as unknown as Database["public"]["Tables"]["catalog_nodes"]["Insert"]["required_fields"],
            service_instructions: isFinalPurchase && instructions.trim() ? instructions.trim() : null,
            seo_description: seoDesc.trim() || null,
            warning_enabled: warningEnabled,
            warning_title: warningEnabled && warningTitle.trim() ? warningTitle.trim() : null,
            warning_message: warningEnabled && warningMessage.trim() ? warningMessage.trim() : null,
          })
          .select("id")
          .single();

        if (error || !created) throw error ?? new Error("No se pudo guardar");
        savedParentId = created.id;
      }

      // Asegurar que el contenedor padre elegido quede marcado como contenedor (is_direct_to_info = false)
      if (effectiveParentId) {
        await supabase
          .from("catalog_nodes")
          .update({ is_direct_to_info: false })
          .eq("id", effectiveParentId)
          .eq("is_direct_to_info", true);
      }

      let nestedCount = 0;
      if (!isFinalPurchase && childDrafts.length > 0) {
        nestedCount = await insertDraftTree(
          supabase,
          savedParentId,
          nextChildLevel,
          childDrafts,
          existingSlugs,
          effectiveSource
        );
      }

      toast.success(
        nestedCount > 0
          ? `"${name.trim()}" guardado con ${nestedCount} subnivel(es)`
          : `"${name.trim()}" guardado`
      );
      setModalOpen(false);
      await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});
      await loadNodes();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (node: CatalogNode) => {
    const supabase = createClient();
    const { error } = await supabase.from("catalog_nodes").delete().eq("id", node.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`"${node.name}" eliminado`);
    fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});
    loadNodes();
  };

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const manualCount = useMemo(
    () => nodes.filter((n) => (n.catalog_source || "MANUAL") === "MANUAL").length,
    [nodes],
  );
  const apiCount = useMemo(
    () => nodes.filter((n) => n.catalog_source === "API").length,
    [nodes],
  );

  const sectionNodes = useMemo(() => {
    if (activeSection === "ALL") return nodes;
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const matching = nodes.filter((n) => (n.catalog_source || "MANUAL") === activeSection);
    const includedIds = new Set(matching.map((n) => n.id));

    for (const n of matching) {
      let curParentId = n.parent_id;
      let guard = 0;
      while (curParentId && guard < 10) {
        includedIds.add(curParentId);
        curParentId = byId.get(curParentId)?.parent_id ?? null;
        guard++;
      }
    }

    return nodes.filter((n) => includedIds.has(n.id));
  }, [nodes, activeSection]);

  const childrenMap = useMemo(() => {
    const validIds = new Set(sectionNodes.map((n) => n.id));
    const map = new Map<string | null, CatalogNode[]>();
    for (const n of sectionNodes) {
      const key = n.parent_id && validIds.has(n.parent_id) ? n.parent_id : null;
      const arr = map.get(key) ?? [];
      arr.push(n);
      map.set(key, arr);
    }
    for (const [key, arr] of map.entries()) {
      arr.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      map.set(key, arr);
    }
    return map;
  }, [sectionNodes]);

  // Estado de arrastre unificado PC (mouse) + Móvil (touch) con Pointer Events
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragParentKey, setDragParentKey] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const draggingRef = useRef<{ nodeId: string; parentKey: string } | null>(null);
  const dragOverIdRef = useRef<string | null>(null);
  const nodesRef = useRef<CatalogNode[]>(nodes);
  nodesRef.current = nodes;

  const persistSiblingOrder = async (orderedSiblings: CatalogNode[]) => {
    const orderById = new Map<string, number>();
    orderedSiblings.forEach((item, idx) => {
      orderById.set(item.id, idx * 10);
    });

    // Actualización optimista inmediata en UI
    setNodes((prev) =>
      prev.map((n) => (orderById.has(n.id) ? { ...n, sort_order: orderById.get(n.id)! } : n))
    );

    try {
      const supabase = createClient();
      const results = await Promise.all(
        orderedSiblings.map((item, idx) =>
          supabase
            .from("catalog_nodes")
            .update({ sort_order: idx * 10 })
            .eq("id", item.id)
        )
      );
      const firstErr = results.find((r) => r.error)?.error;
      if (firstErr) throw firstErr;

      await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});
      toast.success("Orden guardado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar el orden");
      await loadNodes();
    }
  };

  const reorderSiblingsByIds = async (
    parentId: string | null,
    fromId: string,
    toId: string
  ) => {
    if (fromId === toId) return;
    const siblings = [...(childrenMap.get(parentId) ?? [])];
    const fromIdx = siblings.findIndex((s) => s.id === fromId);
    const toIdx = siblings.findIndex((s) => s.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = siblings.splice(fromIdx, 1);
    siblings.splice(toIdx, 0, moved);
    await persistSiblingOrder(siblings);
  };

  const nudgeSibling = async (
    parentId: string | null,
    nodeId: string,
    direction: -1 | 1
  ) => {
    const siblings = [...(childrenMap.get(parentId) ?? [])];
    const idx = siblings.findIndex((s) => s.id === nodeId);
    const targetIdx = idx + direction;
    if (idx === -1 || targetIdx < 0 || targetIdx >= siblings.length) return;

    const [moved] = siblings.splice(idx, 1);
    siblings.splice(targetIdx, 0, moved);
    await persistSiblingOrder(siblings);
  };

  const startPointerDrag = (
    e: React.PointerEvent<HTMLButtonElement>,
    nodeId: string,
    parentId: string | null
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const parentKey = parentId ?? "__ROOT__";
    draggingRef.current = { nodeId, parentKey };
    dragOverIdRef.current = nodeId;
    setDraggingId(nodeId);
    setDragParentKey(parentKey);
    setDragOverId(nodeId);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(12);
      } catch {
        // ignore
      }
    }

    const handleMove = (moveEvent: PointerEvent) => {
      if (!draggingRef.current) return;
      const { parentKey: pKey } = draggingRef.current;

      // Buscar el hermano más cercano a la coordenada Y del puntero/dedo
      const siblingEls = document.querySelectorAll<HTMLElement>(
        `[data-drag-parent="${pKey}"]`
      );
      let closestId: string | null = null;
      let minDist = Number.POSITIVE_INFINITY;

      siblingEls.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const centerY = rect.top + rect.height / 2;
        const dist = Math.abs(moveEvent.clientY - centerY);
        if (dist < minDist) {
          minDist = dist;
          closestId = el.dataset.dragNodeId ?? null;
        }
      });

      if (closestId && closestId !== dragOverIdRef.current) {
        dragOverIdRef.current = closestId;
        setDragOverId(closestId);
      }
    };

    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);

      const currentDrag = draggingRef.current;
      const targetId = dragOverIdRef.current;

      draggingRef.current = null;
      dragOverIdRef.current = null;
      setDraggingId(null);
      setDragParentKey(null);
      setDragOverId(null);

      if (currentDrag && targetId && currentDrag.nodeId !== targetId) {
        const resolvedParentId =
          currentDrag.parentKey === "__ROOT__" ? null : currentDrag.parentKey;
        const siblings = nodesRef.current
          .filter((n) => (n.parent_id ?? null) === resolvedParentId)
          .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
        const fromIdx = siblings.findIndex((s) => s.id === currentDrag.nodeId);
        const toIdx = siblings.findIndex((s) => s.id === targetId);
        if (fromIdx !== -1 && toIdx !== -1) {
          const [moved] = siblings.splice(fromIdx, 1);
          siblings.splice(toIdx, 0, moved);
          void persistSiblingOrder(siblings);
        } else {
          void reorderSiblingsByIds(resolvedParentId, currentDrag.nodeId, targetId);
        }
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
  };

  const toggleCollapse = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const parentIdsWithChildren = useMemo(() => {
    const ids: string[] = [];
    for (const [key, list] of childrenMap.entries()) {
      if (key && list.length > 0) ids.push(key);
    }
    return ids;
  }, [childrenMap]);

  const allExpanded =
    parentIdsWithChildren.length > 0 &&
    parentIdsWithChildren.every((id) => expandedIds.has(id));

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(parentIdsWithChildren));
    }
  };

  const renderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const list = childrenMap.get(parentId) ?? [];
    const parentKey = parentId ?? "__ROOT__";

    return list.map((node, index) => {
      const childList = childrenMap.get(node.id) ?? [];
      const hasChildren = childList.length > 0;
      const isCollapsed = !expandedIds.has(node.id);
      const canHaveChildren = !node.is_direct_to_info;
      const nextLabel = LEVEL_LABELS[LEVEL_NEXT[node.level_type]];
      const fieldsCount = Array.isArray(node.required_fields) ? node.required_fields.length : 0;
      const isDraggingThis = draggingId === node.id;
      const isDropTarget =
        draggingId !== null &&
        draggingId !== node.id &&
        dragParentKey === parentKey &&
        dragOverId === node.id;
      const canReorder = list.length > 1;

      return (
        <div key={node.id} className="space-y-2">
          <div
            data-drag-node-id={node.id}
            data-drag-parent={parentKey}
            style={{ marginLeft: `${depth * 20}px` }}
            onClick={hasChildren ? () => toggleCollapse(node.id) : undefined}
            role={hasChildren ? "button" : undefined}
            tabIndex={hasChildren ? 0 : undefined}
            aria-expanded={hasChildren ? !isCollapsed : undefined}
            onKeyDown={
              hasChildren
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleCollapse(node.id);
                    }
                  }
                : undefined
            }
            className={`flex flex-wrap items-center justify-between gap-3 border p-3 transition-[border-color,background-color,transform,box-shadow] duration-150 ${
              isDraggingThis
                ? "scale-[1.01] border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/10 shadow-[0_12px_32px_rgba(255,183,43,0.22)]"
                : isDropTarget
                  ? "border-t-2 border-[var(--accent-yellow)] bg-[var(--accent-primary)]/10"
                  : "border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
            } ${
              hasChildren
                ? "cursor-pointer hover:border-[var(--accent-yellow)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)]"
                : ""
            }`}
          >
            <div className="flex items-center gap-3">
              {canReorder && (
                <button
                  type="button"
                  aria-label={`Arrastrar para mover ${node.name}`}
                  title="Mantén presionado y arrastra arriba o abajo"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => startPointerDrag(e, node.id, parentId)}
                  className="inline-flex h-8 w-7 shrink-0 touch-none cursor-grab items-center justify-center rounded-md border border-white/10 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:border-[var(--accent-yellow)]/60 hover:text-[var(--accent-yellow)] active:cursor-grabbing active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)]"
                >
                  <GripVertical className="h-4 w-4" />
                </button>
              )}

              {hasChildren ? (
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-[var(--surface-base)] text-[var(--accent-yellow)]">
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </span>
              ) : (
                depth > 0 && <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]/50" />
              )}
              {node.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={node.image}
                  alt={node.name}
                  className="h-11 w-11 border border-[var(--border-hairline)] object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center border border-[var(--border-hairline)] bg-[var(--surface-base)] font-mono text-[10px] text-[var(--ink-muted)]">
                  IMG
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-[var(--ink-primary)]">{node.name}</p>
                  {node.catalog_source === "API" && (
                    <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                      API
                    </span>
                  )}
                  {node.warning_enabled && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#FFB72B]/50 bg-[#FFB72B]/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FFD24D]">
                      <AlertTriangle className="h-3 w-3" />
                      <span>Aviso activo</span>
                    </span>
                  )}
                  {node.parent_id === null && node.level_type !== "CATEGORY" && (
                    <span className="rounded-full border border-amber-500/50 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-300">
                      Sin categoría (oculto en portada)
                    </span>
                  )}
                  {hasChildren && (
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                      {childList.length} {childList.length === 1 ? "opción" : "opciones"}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--ink-muted)]">
                  <span className="text-[var(--accent-yellow)]">
                    {LEVEL_LABELS[node.level_type]}
                  </span>
                  <span>/c/{node.slug}</span>
                  {node.is_direct_to_info && (
                    <span className="font-bold tabular-nums text-[var(--ink-primary)]">
                      · {typeof node.price === "number" ? `$${Number(node.price).toFixed(2)} USD` : "Sin precio"}
                    </span>
                  )}
                  {node.is_direct_to_info && fieldsCount > 0 && (
                    <span className="text-[var(--accent-yellow)]">· {fieldsCount} campo(s)</span>
                  )}
                  {node.uses_stock_storage && (
                    <span className="text-[var(--accent-pink)]">· Stock Auto</span>
                  )}
                </div>
              </div>
            </div>

            <div
              className="flex flex-wrap items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {canReorder && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Subir ${node.name}`}
                    disabled={index === 0}
                    onClick={() => void nudgeSibling(parentId, node.id, -1)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Bajar ${node.name}`}
                    disabled={index === list.length - 1}
                    onClick={() => void nudgeSibling(parentId, node.id, 1)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[var(--surface-base)] text-[var(--ink-muted)] hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {canHaveChildren && (
                <ActionButton
                  variant="highlight"
                  className="px-3 py-1.5 text-xs"
                  onClick={() => openCreator(node)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Agregar {nextLabel}</span>
                </ActionButton>
              )}
              <ActionButton
                variant="hairline"
                className="px-2.5 py-1.5 text-xs"
                onClick={() => openEditor(node)}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Editar</span>
              </ActionButton>
              <ActionButton
                variant="hairline"
                className="px-2.5 py-1.5 text-xs"
                onClick={() => handleDelete(node)}
                title="Eliminar"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </ActionButton>
            </div>
          </div>

          {!isCollapsed && renderTree(node.id, depth + 1)}
        </div>
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
            Catálogo
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Crea tus categorías principales una sola vez y ubica dentro productos manuales o de API
            en cualquier nivel (Subcategoría, Producto o Subproducto).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {parentIdsWithChildren.length > 0 && (
            <ActionButton variant="hairline" className="text-xs" onClick={toggleAll}>
              {allExpanded ? "Ocultar todo" : "Expandir todo"}
            </ActionButton>
          )}
          <ActionButton variant="tactile" onClick={() => openCreator(null)}>
            <Plus className="h-4 w-4" />
            <span>Crear Categoría</span>
          </ActionButton>
        </div>
      </div>

      {/* Filtros de vista: Todos / Catálogo Manual / Catálogo API */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveSection("ALL")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-[border-color,background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] ${
            activeSection === "ALL"
              ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/15 text-[var(--accent-yellow)]"
              : "border-white/10 bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-white"
          }`}
        >
          <span>Todos</span>
          <span className="rounded-full bg-black/40 px-2 py-0.5 font-mono text-[10px] tabular-nums">
            {nodes.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection("MANUAL")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-[border-color,background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] ${
            activeSection === "MANUAL"
              ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/15 text-[var(--accent-yellow)]"
              : "border-white/10 bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-white"
          }`}
        >
          <span>Catálogo Manual</span>
          <span className="rounded-full bg-black/40 px-2 py-0.5 font-mono text-[10px] tabular-nums">
            {manualCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection("API")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-[border-color,background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] ${
            activeSection === "API"
              ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/15 text-[var(--accent-yellow)]"
              : "border-white/10 bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-white"
          }`}
        >
          <span>Catálogo API</span>
          <span className="rounded-full bg-black/40 px-2 py-0.5 font-mono text-[10px] tabular-nums">
            {apiCount}
          </span>
        </button>
      </div>

      {loading ? (
        <p className="font-mono text-xs text-[var(--ink-muted)]">Cargando catálogo...</p>
      ) : sectionNodes.length > 0 ? (
        <div className="space-y-3">{renderTree(null, 0)}</div>
      ) : (
        <div className="border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-10 text-center">
          <p className="font-[var(--font-display)] text-lg font-bold text-[var(--ink-primary)]">
            {activeSection === "API"
              ? "Aún no hay categorías ni productos en Catálogo API"
              : "Aún no hay categorías en Catálogo Manual"}
          </p>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            {activeSection === "API"
              ? "Crea aquí tus categorías para productos API o aprueba productos desde Centro de APIs."
              : "Pulsa el botón para crear tu primera categoría manual y definir sus subniveles."}
          </p>
          <div className="mt-5">
            <ActionButton variant="tactile" onClick={() => openCreator(null)}>
              <Plus className="h-4 w-4" />
              <span>Crear Primera Categoría</span>
            </ActionButton>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[#121216] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <div>
                <h2 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                  {editingNode
                    ? `Editar ${LEVEL_LABELS[activeLevel]}`
                    : `Crear ${LEVEL_LABELS[activeLevel]}`}
                </h2>
                {parentNode && (
                  <p className="font-mono text-xs text-[var(--accent-yellow)]">
                    Dentro de: {parentNode.name}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setModalOpen(false)}
                className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              <label className="block space-y-1.5 rounded-xl border border-[var(--accent-yellow)]/40 bg-[var(--surface-base)] p-3.5">
                <span className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
                  <Pencil className="h-3.5 w-3.5" />
                  <span>
                    {editingNode
                      ? `Editar nombre de ${LEVEL_LABELS[activeLevel]} *`
                      : `Nombre de ${LEVEL_LABELS[activeLevel]} *`}
                  </span>
                </span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Streaming, Juegos, Gift Cards"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-sm font-semibold text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                />
              </label>

              {editingNode && (childrenMap.get(editingNode.id) ?? []).length > 0 && (
                <div className="space-y-2 rounded-xl border border-white/15 bg-[var(--surface-base)] p-3.5">
                  <span className="block font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
                    Subniveles ya creados dentro de &quot;{editingNode.name}&quot; (
                    {(childrenMap.get(editingNode.id) ?? []).length})
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(childrenMap.get(editingNode.id) ?? []).map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => openEditor(child)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-[border-color,color,transform] duration-150 hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)] active:scale-[0.98]"
                      >
                        <Pencil className="h-3 w-3 text-[var(--accent-yellow)]" />
                        <span>{child.name}</span>
                      </button>
                    ))}
                  </div>
                  <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                    Haz clic en cualquiera para editar su nombre, precio o advertencia especial.
                  </p>
                </div>
              )}

              <CatalogLocationPicker
                nodes={nodes}
                value={selectedParentId}
                onChange={setSelectedParentId}
                onNodeCreated={(created) => setNodes((prev) => [...prev, created])}
                onNodeRenamed={(updated) =>
                  setNodes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)))
                }
                excludeNodeId={editingNode?.id ?? null}
                allowRoot={allowRootLocation}
                itemLabel={name.trim() || LEVEL_LABELS[activeLevel]}
              />

              <div className="space-y-2">
                <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Imagen ({LEVEL_LABELS[activeLevel]}) — Opcional
                </span>
                <div className="flex items-center gap-4">
                  {imagePreview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imagePreview}
                      alt="Vista previa"
                      className="h-16 w-16 border border-[var(--accent-yellow)] object-cover"
                    />
                  )}
                  <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--border-hairline)] bg-[var(--surface-base)] px-4 py-3.5 text-xs text-[var(--ink-primary)] hover:border-[var(--accent-yellow)]">
                    <ImagePlus className="h-4 w-4 text-[var(--accent-yellow)]" />
                    <span>
                      {imageFile
                        ? imageFile.name
                        : imagePreview
                          ? "Cambiar imagen (opcional)"
                          : "Subir imagen (PNG, JPG, WEBP — opcional)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        setImageFile(f);
                        setImagePreview(f ? URL.createObjectURL(f) : editingNode?.image ?? null);
                      }}
                    />
                  </label>
                </div>
              </div>

              {!forcedFinal && (
                <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-4">
                  <span className="block text-sm font-semibold text-[var(--ink-primary)]">
                    ¿Se deriva en subcategorías / opciones internas?
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <ActionButton
                      variant={hasSublevels ? "highlight" : "hairline"}
                      className="text-xs"
                      onClick={() => {
                        setHasSublevels(true);
                        if (childDrafts.length === 0) {
                          setChildDrafts([createEmptyChildDraft()]);
                        }
                      }}
                    >
                      Sí, tendrá subniveles
                    </ActionButton>
                    <ActionButton
                      variant={!hasSublevels ? "tactile" : "hairline"}
                      className="text-xs"
                      onClick={() => setHasSublevels(false)}
                    >
                      No, poner precio aquí
                    </ActionButton>
                  </div>
                </div>
              )}

              {!forcedFinal && hasSublevels && (
                <DraftChildrenList
                  drafts={childDrafts}
                  levelType={nextChildLevel}
                  parentName={name.trim() || LEVEL_LABELS[activeLevel]}
                  onUpdate={(targetId, updater) =>
                    setChildDrafts((prev) => updateDraftById(prev, targetId, updater))
                  }
                  onRemove={(targetId) =>
                    setChildDrafts((prev) => removeDraftById(prev, targetId))
                  }
                  onAddSibling={() =>
                    setChildDrafts((prev) => [...prev, createEmptyChildDraft()])
                  }
                />
              )}

              {showPriceStep && (
                <div className="space-y-4 border border-[var(--accent-yellow)]/60 bg-[var(--surface-base)] p-4">
                  <label className="block space-y-1.5">
                    <span className="font-mono text-xs uppercase text-[var(--accent-yellow)]">
                      Precio Base (USD) — opcional mientras pruebas
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="Ej. 5.00"
                      className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 font-mono text-base tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-primary)]">
                    <input
                      type="checkbox"
                      checked={usesStock}
                      onChange={(e) => setUsesStock(e.target.checked)}
                    />
                    <span>¿Está vinculado a Stock en Almacenamiento?</span>
                  </label>

                  <RequiredFieldsBuilder fields={requiredFields} onChange={setRequiredFields} />

                  <textarea
                    rows={2}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Instrucciones del servicio para el comprador (opcional)"
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  />
                </div>
              )}

              {/* Advertencia Especial (Modal Emergente opcional al abrir en la tienda) */}
              <div className="space-y-3 rounded-xl border border-[#FFB72B]/40 bg-[var(--surface-base)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-[#FFD24D]" />
                    <span className="text-sm font-semibold text-[var(--ink-primary)]">
                      Advertencia Especial (Modal Emergente)
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={warningEnabled}
                    onClick={() => setWarningEnabled((prev) => !prev)}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-xs font-bold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB72B] ${
                      warningEnabled
                        ? "border-[#FFB72B] bg-[#FFB72B]/20 text-[#FFD24D]"
                        : "border-white/15 bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-white"
                    }`}
                  >
                    <span>{warningEnabled ? "ACTIVADA — Mostrar al cliente" : "Desactivada"}</span>
                  </button>
                </div>

                {warningEnabled && (
                  <div className="space-y-2.5 pt-1">
                    <input
                      value={warningTitle}
                      onChange={(e) => setWarningTitle(e.target.value)}
                      placeholder="Título de la advertencia (ej. Solo cuentas +18 / Importante)"
                      className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                    />
                    <textarea
                      required={warningEnabled}
                      rows={3}
                      value={warningMessage}
                      onChange={(e) => setWarningMessage(e.target.value)}
                      placeholder="Escribe el aviso especial que verá el cliente en la ventana emergente..."
                      className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                    />
                    <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                      El cliente podrá cerrarla con la X, tocando fuera o deslizando en cualquier dirección.
                    </p>
                  </div>
                )}
              </div>

              <input
                value={seoDesc}
                onChange={(e) => setSeoDesc(e.target.value)}
                placeholder="Descripción breve / SEO (opcional)"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              />

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <ActionButton variant="hairline" onClick={() => setModalOpen(false)}>
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="tactile" disabled={saving}>
                  {saving ? "Guardando..." : editingNode ? "Guardar Cambios" : "Guardar"}
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
