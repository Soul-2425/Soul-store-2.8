"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { PricingGrade, PricingRole } from "@/lib/pricing/engine";

const STORAGE_KEY = "soul_admin_price_preview";

export const PREVIEW_ROLES: Array<{ code: PricingRole; label: string }> = [
  { code: "CUSTOMER", label: "Cliente" },
  { code: "RESELLER", label: "Revendedor" },
];

export const PREVIEW_GRADES: Array<{ code: PricingGrade; label: string }> = [
  { code: "GRADE_4", label: "Grado 4" },
  { code: "GRADE_3", label: "Grado 3" },
  { code: "GRADE_2", label: "Grado 2" },
  { code: "GRADE_1", label: "Grado 1" },
  { code: "SPECIAL", label: "Especial" },
];

interface AdminPricePreviewContextValue {
  isStaff: boolean;
  previewRole: PricingRole;
  previewGrade: PricingGrade;
  isCustomPreview: boolean;
  setPreviewRole: (role: PricingRole) => void;
  setPreviewGrade: (grade: PricingGrade) => void;
  resetPreview: () => void;
}

const AdminPricePreviewContext = createContext<AdminPricePreviewContextValue | null>(null);

function isValidRole(val: unknown): val is PricingRole {
  return val === "CUSTOMER" || val === "RESELLER";
}

function isValidGrade(val: unknown): val is PricingGrade {
  return (
    val === "GRADE_4" ||
    val === "GRADE_3" ||
    val === "GRADE_2" ||
    val === "GRADE_1" ||
    val === "SPECIAL"
  );
}

export function AdminPricePreviewProvider({
  isStaff,
  initialRole,
  initialGrade,
  children,
}: {
  isStaff: boolean;
  initialRole: PricingRole;
  initialGrade: PricingGrade;
  children: React.ReactNode;
}) {
  const [previewRole, setPreviewRoleState] = useState<PricingRole>(initialRole);
  const [previewGrade, setPreviewGradeState] = useState<PricingGrade>(initialGrade);

  useEffect(() => {
    if (!isStaff) {
      setPreviewRoleState(initialRole);
      setPreviewGradeState(initialGrade);
      return;
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { role?: unknown; grade?: unknown };
      if (isValidRole(parsed.role)) setPreviewRoleState(parsed.role);
      if (isValidGrade(parsed.grade)) setPreviewGradeState(parsed.grade);
    } catch {
      // ignore storage errors
    }
  }, [isStaff, initialRole, initialGrade]);

  const persist = (role: PricingRole, grade: PricingGrade) => {
    if (!isStaff) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ role, grade }));
    } catch {
      // ignore storage errors
    }
  };

  const setPreviewRole = (role: PricingRole) => {
    if (!isStaff) return;
    setPreviewRoleState(role);
    persist(role, previewGrade);
  };

  const setPreviewGrade = (grade: PricingGrade) => {
    if (!isStaff) return;
    setPreviewGradeState(grade);
    persist(previewRole, grade);
  };

  const resetPreview = () => {
    setPreviewRoleState(initialRole);
    setPreviewGradeState(initialGrade);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const isCustomPreview =
    isStaff && (previewRole !== initialRole || previewGrade !== initialGrade);

  return (
    <AdminPricePreviewContext.Provider
      value={{
        isStaff,
        previewRole: isStaff ? previewRole : initialRole,
        previewGrade: isStaff ? previewGrade : initialGrade,
        isCustomPreview,
        setPreviewRole,
        setPreviewGrade,
        resetPreview,
      }}
    >
      {children}
    </AdminPricePreviewContext.Provider>
  );
}

export function useAdminPricePreview() {
  const ctx = useContext(AdminPricePreviewContext);
  if (!ctx) {
    throw new Error("useAdminPricePreview debe usarse dentro de AdminPricePreviewProvider");
  }
  return ctx;
}
