"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type CurrencyRow = Database["public"]["Tables"]["currencies"]["Row"];
type MethodRow = Database["public"]["Tables"]["payment_methods"]["Row"];

interface FieldEntry {
  id: string;
  label: string;
  value: string;
}

function makeField(label = "", value = ""): FieldEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    value,
  };
}

export default function AdminMonedasPagosPage() {
  const [currencies, setCurrencies] = useState<CurrencyRow[]>([]);
  const [methods, setMethods] = useState<MethodRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal de Método de Pago
  const [methodModalOpen, setMethodModalOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<MethodRow | null>(null);
  const [currencyId, setCurrencyId] = useState("");
  const [name, setName] = useState("");
  const [fields, setFields] = useState<FieldEntry[]>([
    makeField("Banco", ""),
    makeField("Teléfono", ""),
  ]);
  const [instructions, setInstructions] = useState("");
  const [isAutoBinance, setIsAutoBinance] = useState(false);
  const [savingMethod, setSavingMethod] = useState(false);

  // Modal de Moneda / País
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);
  const [cCode, setCCode] = useState("");
  const [cName, setCName] = useState("");
  const [cSymbol, setCSymbol] = useState("");
  const [cCountryName, setCCountryName] = useState("");
  const [cCountryCode, setCCountryCode] = useState("");
  const [cFlag, setCFlag] = useState("");
  const [cRate, setCRate] = useState("1");

  const load = async () => {
    setLoading(true);
    const supabase = createClient();
    const [{ data: c }, { data: m }] = await Promise.all([
      supabase.from("currencies").select("*").order("code"),
      supabase.from("payment_methods").select("*").order("name"),
    ]);
    const cList = c ?? [];
    setCurrencies(cList);
    setMethods(m ?? []);
    if (!currencyId && cList[0]) setCurrencyId(cList[0].id);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreateMethod = () => {
    setEditingMethod(null);
    setCurrencyId(currencies[0]?.id ?? "");
    setName("");
    setFields([makeField("Banco", ""), makeField("Teléfono", "")]);
    setInstructions("");
    setIsAutoBinance(false);
    setMethodModalOpen(true);
  };

  const openEditMethod = (method: MethodRow) => {
    setEditingMethod(method);
    setCurrencyId(method.currency_id);
    setName(method.name);
    const raw = (method.payment_details ?? {}) as Record<string, unknown>;
    const entries = Object.entries(raw).map(([k, v]) => makeField(k, String(v ?? "")));
    setFields(entries.length > 0 ? entries : [makeField("", "")]);
    setInstructions(method.instructions ?? "");
    setIsAutoBinance(Boolean(method.is_auto_binance));
    setMethodModalOpen(true);
  };

  const updateField = (id: string, patch: Partial<FieldEntry>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const removeField = (id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSaveMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !currencyId) {
      toast.error("Selecciona moneda y escribe el nombre del método.");
      return;
    }

    const detailsObj: Record<string, string> = {};
    for (const f of fields) {
      const k = f.label.trim();
      const v = f.value.trim();
      if (k && v) {
        detailsObj[k] = v;
      }
    }

    setSavingMethod(true);
    try {
      const supabase = createClient();
      if (editingMethod) {
        const { error } = await supabase
          .from("payment_methods")
          .update({
            currency_id: currencyId,
            name: name.trim(),
            payment_details: detailsObj,
            instructions: instructions.trim() || null,
            is_auto_binance: isAutoBinance,
          })
          .eq("id", editingMethod.id);
        if (error) throw error;
        toast.success(`Método "${name.trim()}" actualizado`);
      } else {
        const { error } = await supabase.from("payment_methods").insert({
          currency_id: currencyId,
          name: name.trim(),
          payment_details: detailsObj,
          instructions: instructions.trim() || null,
          is_auto_binance: isAutoBinance,
          is_active: true,
        });
        if (error) throw error;
        toast.success(`Método "${name.trim()}" creado`);
      }
      setMethodModalOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error guardando método");
    } finally {
      setSavingMethod(false);
    }
  };

  const toggleMethodActive = async (method: MethodRow) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("payment_methods")
      .update({ is_active: !method.is_active })
      .eq("id", method.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    load();
  };

  const deleteMethod = async (method: MethodRow) => {
    const supabase = createClient();
    const { error } = await supabase.from("payment_methods").delete().eq("id", method.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`"${method.name}" eliminado`);
    load();
  };

  const handleCreateCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.from("currencies").insert({
      code: cCode.trim().toUpperCase(),
      name: cName.trim(),
      symbol: cSymbol.trim(),
      country_name: cCountryName.trim(),
      country_code: cCountryCode.trim().toUpperCase(),
      flag_emoji: cFlag.trim() || null,
      exchange_rate_to_usd: Number(cRate) || 1,
      is_active: true,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Moneda / país agregado");
    setCurrencyModalOpen(false);
    setCCode("");
    setCName("");
    setCSymbol("");
    setCCountryName("");
    setCCountryCode("");
    setCFlag("");
    setCRate("1");
    load();
  };

  const getCurrencyLabel = (id: string) => {
    const c = currencies.find((x) => x.id === id);
    return c ? `${c.flag_emoji ?? ""} ${c.code} — ${c.country_name}` : "Moneda";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
          Monedas, Países y Métodos de Pago
        </h1>
        <div className="flex flex-wrap gap-2">
          <ActionButton variant="hairline" className="text-xs" onClick={() => setCurrencyModalOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Agregar Moneda / País</span>
          </ActionButton>
          <ActionButton variant="tactile" className="text-xs" onClick={openCreateMethod}>
            <Plus className="h-4 w-4" />
            <span>Crear Método de Pago</span>
          </ActionButton>
        </div>
      </div>

      {/* Lista de Métodos de Pago */}
      {loading ? (
        <p className="font-mono text-xs text-[var(--ink-muted)]">Cargando métodos de pago...</p>
      ) : methods.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {methods.map((m) => {
            const details = (m.payment_details ?? {}) as Record<string, unknown>;
            const entries = Object.entries(details);
            return (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] uppercase text-[var(--accent-yellow)]">
                        {getCurrencyLabel(m.currency_id)}
                      </span>
                      <h2 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
                        {m.name}
                      </h2>
                    </div>
                    <span
                      className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
                        m.is_auto_binance
                          ? "border-[var(--accent-yellow)] text-[var(--accent-yellow)]"
                          : "border-[var(--border-hairline)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {m.is_auto_binance ? "Binance Auto" : "Manual"}
                    </span>
                  </div>

                  {entries.length > 0 ? (
                    <div className="space-y-1.5">
                      {entries.map(([k, v]) => (
                        <div
                          key={k}
                          className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-1.5 font-mono text-xs"
                        >
                          <span className="text-[var(--ink-muted)]">{k}</span>
                          <span className="font-semibold text-[var(--ink-primary)]">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="font-mono text-xs text-[var(--ink-muted)]">
                      Sin datos para copiar configurados.
                    </p>
                  )}

                  {m.instructions && (
                    <p className="text-xs text-[var(--ink-muted)]">{m.instructions}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <button
                    type="button"
                    onClick={() => toggleMethodActive(m)}
                    className={`cursor-pointer font-mono text-[11px] font-bold uppercase ${
                      m.is_active ? "text-emerald-400" : "text-[var(--accent-primary)]"
                    }`}
                  >
                    {m.is_active ? "Activo" : "Inactivo"}
                  </button>
                  <div className="flex gap-2">
                    <ActionButton
                      variant="hairline"
                      className="px-2.5 py-1 text-xs"
                      onClick={() => openEditMethod(m)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </ActionButton>
                    <ActionButton
                      variant="hairline"
                      className="px-2.5 py-1 text-xs"
                      onClick={() => deleteMethod(m)}
                      title="Eliminar"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ActionButton>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-10 text-center">
          <p className="font-[var(--font-display)] text-lg font-bold text-[var(--ink-primary)]">
            Aún no hay métodos de pago creados
          </p>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Crea tus métodos de pago agregando uno a uno los datos que el cliente debe copiar.
          </p>
          <div className="mt-5">
            <ActionButton variant="tactile" onClick={openCreateMethod}>
              <Plus className="h-4 w-4" />
              <span>Crear Primer Método de Pago</span>
            </ActionButton>
          </div>
        </div>
      )}

      {/* Modal Constructor Visual de Método de Pago */}
      {methodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <h2 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                {editingMethod ? "Editar Método de Pago" : "Crear Método de Pago"}
              </h2>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setMethodModalOpen(false)}
                className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMethod} className="mt-5 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                    Moneda / País *
                  </span>
                  <select
                    required
                    value={currencyId}
                    onChange={(e) => setCurrencyId(e.target.value)}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                  >
                    {currencies.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#141418] text-[#fafafa]">
                        {c.flag_emoji} {c.code} — {c.country_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                    Nombre del Método *
                  </span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Pago Móvil, SPEI, Binance Pay"
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                  />
                </label>
              </div>

              {/* Constructor visual de campos a copiar */}
              <div className="space-y-3 border border-[var(--accent-yellow)]/70 bg-[var(--surface-base)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
                  <span className="font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
                    Campos y Datos a Copiar por el Cliente
                  </span>
                  <ActionButton
                    variant="hairline"
                    className="px-2.5 py-1 text-xs"
                    onClick={() => setFields((prev) => [...prev, makeField("", "")])}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Agregar campo</span>
                  </ActionButton>
                </div>

                <div className="space-y-2.5">
                  {fields.map((field) => (
                    <div key={field.id} className="grid gap-2 sm:grid-cols-[0.8fr_1.2fr_auto]">
                      <input
                        value={field.label}
                        onChange={(e) => updateField(field.id, { label: e.target.value })}
                        placeholder="Campo (ej. Banco, Cédula)"
                        className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                      />
                      <input
                        value={field.value}
                        onChange={(e) => updateField(field.id, { value: e.target.value })}
                        placeholder="Dato a copiar (ej. Banesco, 0424-8901572)"
                        className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Eliminar campo"
                        onClick={() => removeField(field.id)}
                        className="inline-flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] px-2.5 text-[var(--ink-muted)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Instrucciones para el cliente (opcional)
                </span>
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Ej. Realiza el pago exacto y adjunta la captura del comprobante."
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={isAutoBinance}
                  onChange={(e) => setIsAutoBinance(e.target.checked)}
                />
                <span>Es método automático Binance Pay</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <ActionButton variant="hairline" onClick={() => setMethodModalOpen(false)}>
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="tactile" disabled={savingMethod}>
                  {savingMethod ? "Guardando..." : editingMethod ? "Guardar Cambios" : "Crear Método"}
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Agregar Moneda / País */}
      {currencyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <h2 className="font-[var(--font-display)] text-2xl font-bold">
                Agregar Moneda / País
              </h2>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setCurrencyModalOpen(false)}
                className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCurrency} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value)}
                  placeholder="Código (ej. COP)"
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
                />
                <input
                  required
                  value={cSymbol}
                  onChange={(e) => setCSymbol(e.target.value)}
                  placeholder="Símbolo (ej. $)"
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
                />
              </div>
              <input
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Nombre moneda (ej. Peso Colombiano)"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  value={cCountryName}
                  onChange={(e) => setCCountryName(e.target.value)}
                  placeholder="País (Colombia)"
                  className="col-span-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
                />
                <input
                  required
                  value={cCountryCode}
                  onChange={(e) => setCCountryCode(e.target.value)}
                  placeholder="CO"
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={cFlag}
                  onChange={(e) => setCFlag(e.target.value)}
                  placeholder="Bandera (🇨🇴)"
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs"
                />
                <input
                  required
                  type="number"
                  step="0.0001"
                  value={cRate}
                  onChange={(e) => setCRate(e.target.value)}
                  placeholder="Tasa vs 1 USD"
                  className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <ActionButton variant="hairline" onClick={() => setCurrencyModalOpen(false)}>
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="highlight">
                  Guardar Moneda
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
