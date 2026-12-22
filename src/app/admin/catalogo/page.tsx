"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import {
  RequiredFieldsBuilder,
  normalizeStoredFields,
  serializeFieldsForDb,
  type ServiceRequiredField,
} from "@/components/admin/required-fields-builder";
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
  const isForcedFinal = levelType === "INFO_FINAL";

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

                <div className="flex flex-wrap items-center gap-3">
                  {!isForcedFinal && (
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--ink-primary)]">
                      <input
                        type="checkbox"
                        checked={child.hasMoreSublevels}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          onUpdate(child.tempId, (d) => ({
                            ...d,
                            hasMoreSublevels: checked,
                            children:
                              checked && d.children.length === 0
                                ? [createEmptyChildDraft()]
                                : d.children,
                          }));
                        }}
                      />
                      <span>También tendrá subniveles</span>
                    </label>
                  )}

                  {!showNestedChildren && (
                    <>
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
                    </>
                  )}
                </div>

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

  const [modalOpen, setModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<CatalogNode | null>(null);
  const [parentNode, setParentNode] = useState<CatalogNode | null>(null);
  const [name, setName] = useState("");
  const [hasSublevels, setHasSublevels] = useState<boolean>(false);
  const [price, setPrice] = useState("");
  const [usesStock, setUsesStock] = useState(false);
  const [requiredFields, setRequiredFields] = useState<ServiceRequiredField[]>([]);
  const [instructions, setInstructions] = useState("");
  const [seoDesc, setSeoDesc] = useState("");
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
    setName("");
    setHasSublevels(false);
    setPrice("");
    setUsesStock(false);
    setRequiredFields([]);
    setInstructions("");
    setSeoDesc("");
    setImageFile(null);
    setImagePreview(null);
    setChildDrafts([]);
    setModalOpen(true);
  };

  const openEditor = (node: CatalogNode) => {
    setEditingNode(node);
    setParentNode(nodes.find((n) => n.id === node.parent_id) ?? null);
    setName(node.name);
    setHasSublevels(!node.is_direct_to_info && node.level_type !== "INFO_FINAL");
    setPrice(typeof node.price === "number" ? String(node.price) : "");
    setUsesStock(Boolean(node.uses_stock_storage));
    setRequiredFields(normalizeStoredFields(node.required_fields));
    setInstructions(node.service_instructions ?? "");
    setSeoDesc(node.seo_description ?? "");
    setImageFile(null);
    setImagePreview(node.image ?? null);
    setChildDrafts([]);
    setModalOpen(true);
  };

  const activeLevel: CatalogNode["level_type"] = editingNode
    ? editingNode.level_type
    : parentNode
      ? LEVEL_NEXT[parentNode.level_type]
      : "CATEGORY";
  const nextChildLevel = LEVEL_NEXT[activeLevel];
  const forcedFinal = activeLevel === "INFO_FINAL";
  const showPriceStep = forcedFinal || !hasSublevels;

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
    existingSlugs: Set<string>
  ): Promise<number> => {
    let insertedCount = 0;

    for (const draft of drafts) {
      if (!draft.name.trim()) continue;
      const childImg = draft.imageFile ? await uploadImage(draft.imageFile) : null;
      const isFinal = !draft.hasMoreSublevels || childLevel === "INFO_FINAL";
      const serializedFields = isFinal ? serializeFieldsForDb(draft.requiredFields) : [];

      const { data: created, error } = await supabase
        .from("catalog_nodes")
        .insert({
          name: draft.name.trim(),
          slug: makeSlug(draft.name, existingSlugs),
          parent_id: parentId,
          level_type: childLevel,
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
          existingSlugs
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

    const isFinalPurchase = !hasSublevels || activeLevel === "INFO_FINAL";
    setSaving(true);

    try {
      const supabase = createClient();
      const existingSlugs = new Set(nodes.map((n) => n.slug));

      let imageUrl: string | null = editingNode?.image ?? null;
      if (imageFile) imageUrl = await uploadImage(imageFile);

      const parsedPrice = isFinalPurchase && price.trim() !== "" ? Number(price) : null;
      const serializedFields = isFinalPurchase ? serializeFieldsForDb(requiredFields) : [];
      let savedParentId: string;

      if (editingNode) {
        const { error } = await supabase
          .from("catalog_nodes")
          .update({
            name: name.trim(),
            image: imageUrl,
            is_direct_to_info: isFinalPurchase,
            uses_stock_storage: isFinalPurchase ? usesStock : false,
            price: parsedPrice,
            required_fields: serializedFields as unknown as Database["public"]["Tables"]["catalog_nodes"]["Update"]["required_fields"],
            service_instructions: isFinalPurchase && instructions.trim() ? instructions.trim() : null,
            seo_description: seoDesc.trim() || null,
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
            parent_id: parentNode?.id ?? null,
            level_type: activeLevel,
            image: imageUrl,
            is_direct_to_info: isFinalPurchase,
            uses_stock_storage: isFinalPurchase ? usesStock : false,
            price: parsedPrice,
            required_fields: serializedFields as unknown as Database["public"]["Tables"]["catalog_nodes"]["Insert"]["required_fields"],
            service_instructions: isFinalPurchase && instructions.trim() ? instructions.trim() : null,
            seo_description: seoDesc.trim() || null,
          })
          .select("id")
          .single();

        if (error || !created) throw error ?? new Error("No se pudo guardar");
        savedParentId = created.id;
      }

      let nestedCount = 0;
      if (!isFinalPurchase && childDrafts.length > 0) {
        nestedCount = await insertDraftTree(
          supabase,
          savedParentId,
          nextChildLevel,
          childDrafts,
          existingSlugs
        );
      }

      toast.success(
        nestedCount > 0
          ? `"${name.trim()}" guardado con ${nestedCount} subnivel(es)`
          : `"${name.trim()}" guardado`
      );
      setModalOpen(false);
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
    loadNodes();
  };

  const childrenMap = useMemo(() => {
    const map = new Map<string | null, CatalogNode[]>();
    for (const n of nodes) {
      const key = n.parent_id ?? null;
      const arr = map.get(key) ?? [];
      arr.push(n);
      map.set(key, arr);
    }
    return map;
  }, [nodes]);

  const renderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const list = childrenMap.get(parentId) ?? [];
    return list.map((node) => {
      const canHaveChildren = !node.is_direct_to_info && node.level_type !== "INFO_FINAL";
      const nextLabel = LEVEL_LABELS[LEVEL_NEXT[node.level_type]];
      const fieldsCount = Array.isArray(node.required_fields) ? node.required_fields.length : 0;

      return (
        <div key={node.id} className="space-y-2">
          <div
            style={{ marginLeft: `${depth * 20}px` }}
            className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3"
          >
            <div className="flex items-center gap-3">
              {depth > 0 && <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]" />}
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
                <p className="font-semibold text-[var(--ink-primary)]">{node.name}</p>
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

            <div className="flex flex-wrap items-center gap-2">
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

          {renderTree(node.id, depth + 1)}
        </div>
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
          Catálogo
        </h1>
        <ActionButton variant="tactile" onClick={() => openCreator(null)}>
          <Plus className="h-4 w-4" />
          <span>Crear Categoría</span>
        </ActionButton>
      </div>

      {loading ? (
        <p className="font-mono text-xs text-[var(--ink-muted)]">Cargando catálogo...</p>
      ) : nodes.length > 0 ? (
        <div className="space-y-3">{renderTree(null, 0)}</div>
      ) : (
        <div className="border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-10 text-center">
          <p className="font-[var(--font-display)] text-lg font-bold text-[var(--ink-primary)]">
            Aún no hay categorías creadas
          </p>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Pulsa el botón para crear tu primera categoría y definir sus subniveles directamente hacia abajo.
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6">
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
              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Nombre de {LEVEL_LABELS[activeLevel]} *
                </span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Streaming, Juegos, Gift Cards"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                />
              </label>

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
