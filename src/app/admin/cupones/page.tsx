"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/ui/action-button";

export default function AdminCouponsPage() {
  const [code, setCode] = useState("soul-");
  const [targetRole, setTargetRole] = useState<"CUSTOMER" | "RESELLER">("CUSTOMER");
  const [targetGrade, setTargetGrade] = useState("GRADE_4");
  const [benefitType, setBenefitType] = useState("SINGLE_PURCHASE_DISCOUNT");
  const [discountPercent, setDiscountPercent] = useState("10");
  const [maxUses, setMaxUses] = useState("50");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        targetRole,
        targetGrade,
        benefitType,
        discountPercent: discountPercent ? Number(discountPercent) : null,
        maxUses: maxUses ? Number(maxUses) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Error creando cupón");
      return;
    }
    setCode("soul-");
    toast.success("Cupón creado y hasheado irreversiblemente (HMAC-SHA256 + Pepper)");
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <span className="font-mono text-xs uppercase text-[var(--accent-pink)]">
          Seguridad Criptográfica Irreversible
        </span>
        <h1 className="font-[var(--font-display)] text-3xl font-bold">
          Cupones y Referidos (soul-)
        </h1>
      </div>

      <form
        onSubmit={handleCreate}
        className="grid max-w-2xl gap-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 sm:grid-cols-2"
      >
        <label className="space-y-1 sm:col-span-2">
          <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
            Código (Prefijo soul- obligatorio)
          </span>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm"
          />
        </label>

        <select
          value={targetRole}
          onChange={(e) => setTargetRole(e.target.value as "CUSTOMER" | "RESELLER")}
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        >
          <option value="CUSTOMER">CUSTOMER</option>
          <option value="RESELLER">RESELLER</option>
        </select>

        <select
          value={targetGrade}
          onChange={(e) => setTargetGrade(e.target.value)}
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        >
          {["GRADE_4", "GRADE_3", "GRADE_2", "GRADE_1", "SPECIAL"].map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <select
          value={benefitType}
          onChange={(e) => setBenefitType(e.target.value)}
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm sm:col-span-2"
        >
          {[
            "SINGLE_USE",
            "SINGLE_PURCHASE_DISCOUNT",
            "MULTI_PURCHASE_DISCOUNT",
            "TIME_LIMITED",
            "FIXED_PRICE_PERMANENT",
          ].map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <input
          type="number"
          value={discountPercent}
          onChange={(e) => setDiscountPercent(e.target.value)}
          placeholder="% Descuento"
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm"
        />

        <input
          type="number"
          value={maxUses}
          onChange={(e) => setMaxUses(e.target.value)}
          placeholder="Máximo de usos"
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm"
        />

        <div className="sm:col-span-2">
          <ActionButton type="submit" variant="tactile">
            Generar Cupón Cifrado
          </ActionButton>
        </div>
      </form>
    </div>
  );
}
