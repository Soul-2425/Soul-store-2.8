"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type ProfileRow = Database["public"]["Tables"]["user_profiles"]["Row"];

export default function AdminRolesPage() {
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);

  const load = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("user_profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (data) setProfiles(data);
  };

  useEffect(() => {
    load();
  }, []);

  const updateProfile = async (
    userId: string,
    baseRole: ProfileRow["base_role"],
    tierGrade: ProfileRow["tier_grade"]
  ) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("user_profiles")
      .update({ base_role: baseRole, tier_grade: tierGrade })
      .eq("user_id", userId);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Rol y grado actualizados");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <span className="font-mono text-xs uppercase text-[var(--accent-pink)]">
          Exclusivo SUPER_ADMIN (RLS estricta)
        </span>
        <h1 className="font-[var(--font-display)] text-3xl font-bold">
          Roles, Grados y Precios por Rango
        </h1>
      </div>

      <div className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-base)] font-mono uppercase text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Rol Base</th>
              <th className="px-4 py-3">Grado</th>
              <th className="px-4 py-3 text-right">Guardar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {profiles.map((p) => (
              <tr key={p.user_id}>
                <td className="px-4 py-3 font-semibold">{p.display_name}</td>
                <td className="px-4 py-3">
                  <select
                    defaultValue={p.base_role}
                    id={`role-${p.user_id}`}
                    className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2 py-1 font-mono text-xs"
                  >
                    {["CUSTOMER", "RESELLER", "MODERATOR", "SUPER_ADMIN"].map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <select
                    defaultValue={p.tier_grade}
                    id={`grade-${p.user_id}`}
                    className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2 py-1 font-mono text-xs"
                  >
                    {["GRADE_4", "GRADE_3", "GRADE_2", "GRADE_1", "SPECIAL"].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  <ActionButton
                    variant="hairline"
                    className="px-3 py-1 text-xs"
                    onClick={() => {
                      const r = (document.getElementById(`role-${p.user_id}`) as HTMLSelectElement)
                        ?.value as ProfileRow["base_role"];
                      const g = (document.getElementById(`grade-${p.user_id}`) as HTMLSelectElement)
                        ?.value as ProfileRow["tier_grade"];
                      updateProfile(p.user_id, r, g);
                    }}
                  >
                    Aplicar
                  </ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
