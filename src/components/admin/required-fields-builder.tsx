"use client";

import { Plus, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";

export type RequiredFieldInputMode =
  | "numbers"
  | "letters"
  | "alphanumeric"
  | "email"
  | "password"
  | "text";

export interface ServiceRequiredField {
  name: string;
  label: string;
  inputMode: RequiredFieldInputMode;
  type: "text" | "email" | "password";
  required: boolean;
}

export const INPUT_MODE_OPTIONS: ReadonlyArray<{
  value: RequiredFieldInputMode;
  label: string;
  type: "text" | "email" | "password";
}> = [
  { value: "numbers", label: "Solo números", type: "text" },
  { value: "letters", label: "Solo letras", type: "text" },
  { value: "alphanumeric", label: "Números y letras (ambos)", type: "text" },
  { value: "email", label: "Correo electrónico", type: "email" },
  { value: "password", label: "Contraseña (oculto)", type: "password" },
  { value: "text", label: "Texto libre", type: "text" },
];

export function slugifyFieldName(label: string, fallbackIndex: number): string {
  const clean = label
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/(^_|_$)/g, "");
  return clean || `campo_${fallbackIndex + 1}`;
}

export function normalizeStoredFields(raw: unknown): ServiceRequiredField[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const label = String(item.label ?? item.name ?? `Campo ${idx + 1}`);
      const rawMode = String(item.inputMode ?? "");
      const rawType = String(item.type ?? "text");
      let inputMode: RequiredFieldInputMode = "text";

      if (
        rawMode === "numbers" ||
        rawMode === "letters" ||
        rawMode === "alphanumeric" ||
        rawMode === "email" ||
        rawMode === "password" ||
        rawMode === "text"
      ) {
        inputMode = rawMode;
      } else if (rawType === "email") {
        inputMode = "email";
      } else if (rawType === "password") {
        inputMode = "password";
      } else if (rawType === "number") {
        inputMode = "numbers";
      }

      const modeMeta = INPUT_MODE_OPTIONS.find((o) => o.value === inputMode)!;

      return {
        name: String(item.name || slugifyFieldName(label, idx)),
        label,
        inputMode,
        type: modeMeta.type,
        required: item.required !== false,
      };
    });
}

export function serializeFieldsForDb(fields: ServiceRequiredField[]): ServiceRequiredField[] {
  return fields
    .filter((f) => f.label.trim().length > 0)
    .map((f, idx) => {
      const modeMeta =
        INPUT_MODE_OPTIONS.find((o) => o.value === f.inputMode) ?? INPUT_MODE_OPTIONS[5];
      return {
        name: slugifyFieldName(f.label, idx),
        label: f.label.trim(),
        inputMode: f.inputMode,
        type: modeMeta.type,
        required: f.required !== false,
      };
    });
}

export function RequiredFieldsBuilder({
  fields,
  onChange,
}: {
  fields: ServiceRequiredField[];
  onChange: (next: ServiceRequiredField[]) => void;
}) {
  const addField = (preset?: Partial<ServiceRequiredField>) => {
    const label = preset?.label ?? "";
    const inputMode = preset?.inputMode ?? "alphanumeric";
    const meta = INPUT_MODE_OPTIONS.find((o) => o.value === inputMode)!;
    onChange([
      ...fields,
      {
        name: slugifyFieldName(label, fields.length),
        label,
        inputMode,
        type: meta.type,
        required: preset?.required ?? true,
      },
    ]);
  };

  const updateAt = (index: number, patch: Partial<ServiceRequiredField>) => {
    onChange(
      fields.map((f, i) => {
        if (i !== index) return f;
        const nextMode = patch.inputMode ?? f.inputMode;
        const modeMeta = INPUT_MODE_OPTIONS.find((o) => o.value === nextMode)!;
        const nextLabel = patch.label ?? f.label;
        return {
          ...f,
          ...patch,
          label: nextLabel,
          name: slugifyFieldName(nextLabel, i),
          inputMode: nextMode,
          type: modeMeta.type,
        };
      })
    );
  };

  const removeAt = (index: number) => {
    onChange(fields.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-bold uppercase text-[var(--accent-pink)]">
          ¿Qué datos se pedirán al cliente?
        </span>
        <ActionButton
          variant="hairline"
          className="px-2.5 py-1 text-[11px]"
          onClick={() => addField()}
        >
          <Plus className="h-3 w-3" />
          <span>Agregar campo</span>
        </ActionButton>
      </div>

      {/* Atajos rápidos */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { label: "ID de Jugador", inputMode: "numbers" as const },
          { label: "Correo", inputMode: "email" as const },
          { label: "Contraseña", inputMode: "password" as const },
          { label: "Región", inputMode: "letters" as const },
        ].map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => addField(preset)}
            className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2 py-1 font-mono text-[10px] text-[var(--ink-muted)] hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)]"
          >
            + {preset.label}
          </button>
        ))}
      </div>

      {fields.length === 0 ? (
        <p className="font-mono text-[11px] text-[var(--ink-muted)]">
          Sin campos extra configurados (puedes agregar ID, correo, contraseña, región, etc.).
        </p>
      ) : (
        <div className="space-y-2">
          {fields.map((field, idx) => (
            <div
              key={idx}
              className="grid gap-2 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-2.5 sm:grid-cols-[1.1fr_1.1fr_auto_auto]"
            >
              <input
                value={field.label}
                onChange={(e) => updateAt(idx, { label: e.target.value })}
                placeholder="Qué pedir (ej. ID, Correo)"
                className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
              />
              <select
                value={field.inputMode}
                onChange={(e) =>
                  updateAt(idx, { inputMode: e.target.value as RequiredFieldInputMode })
                }
                aria-label="Tipo de respuesta aceptada"
                className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
              >
                {INPUT_MODE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#141418] text-[#fafafa]">
                    {opt.label}
                  </option>
                ))}
              </select>
              <label className="flex cursor-pointer items-center gap-1.5 px-1 text-[11px] text-[var(--ink-muted)]">
                <input
                  type="checkbox"
                  checked={field.required !== false}
                  onChange={(e) => updateAt(idx, { required: e.target.checked })}
                />
                <span>Oblig.</span>
              </label>
              <button
                type="button"
                aria-label="Eliminar campo"
                onClick={() => removeAt(idx)}
                className="inline-flex cursor-pointer items-center justify-center px-1.5 text-[var(--ink-muted)] hover:text-[var(--accent-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
