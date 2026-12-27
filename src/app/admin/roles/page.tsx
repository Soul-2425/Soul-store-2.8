"use client";

import { useEffect, useMemo, useState } from "react";
import { Pencil, Search, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type ProfileRow = Database["public"]["Tables"]["user_profiles"]["Row"];
type ManagedUser = ProfileRow & { email: string };

const ROLES = ["CUSTOMER", "RESELLER", "MODERATOR", "SUPER_ADMIN"] as const;
const GRADES = ["GRADE_4", "GRADE_3", "GRADE_2", "GRADE_1", "SPECIAL"] as const;

export default function AdminUsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Modal de edición completa de cuenta
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [nickname, setNickname] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [age, setAge] = useState("");
  const [baseRole, setBaseRole] = useState<ProfileRow["base_role"]>("CUSTOMER");
  const [tierGrade, setTierGrade] = useState<ProfileRow["tier_grade"]>("GRADE_4");
  const [fixedPriceEnabled, setFixedPriceEnabled] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users ?? []);
        return;
      }
      // Fallback solo lectura si aún no está listo
      const supabase = createClient();
      const { data } = await supabase
        .from("user_profiles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (data) {
        setUsers(data.map((p) => ({ ...p, email: "" })));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openEditModal = (u: ManagedUser) => {
    setEditingUser(u);
    setDisplayName(u.display_name);
    setEmail(u.email ?? "");
    setWhatsapp(u.whatsapp ?? "");
    setNickname(u.nickname ?? "");
    setCountryCode(u.country_code ?? "");
    setAge(typeof u.age === "number" ? String(u.age) : "");
    setBaseRole(u.base_role);
    setTierGrade(u.tier_grade);
    setFixedPriceEnabled(Boolean(u.fixed_price_enabled));
    setNewPassword("");
  };

  const quickUpdateRoleGrade = async (
    u: ManagedUser,
    nextRole: ProfileRow["base_role"],
    nextGrade: ProfileRow["tier_grade"]
  ) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: u.user_id,
        displayName: u.display_name,
        email: u.email || undefined,
        whatsapp: u.whatsapp,
        nickname: u.nickname,
        countryCode: u.country_code,
        age: u.age,
        baseRole: nextRole,
        tierGrade: nextGrade,
        fixedPriceEnabled: u.fixed_price_enabled,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "No se pudo actualizar rol y grado");
      return;
    }
    toast.success("Rol y grado actualizados");
    void load();
  };

  const handleSaveFullEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!displayName.trim()) {
      toast.error("El nombre es obligatorio.");
      return;
    }

    const parsedAge = age.trim() === "" ? null : Number(age);
    if (parsedAge !== null && (!Number.isInteger(parsedAge) || parsedAge < 13 || parsedAge > 120)) {
      toast.error("La edad debe estar entre 13 y 120 años.");
      return;
    }

    if (newPassword.trim() && newPassword.trim().length < 6) {
      toast.error("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: editingUser.user_id,
          displayName: displayName.trim(),
          email: email.trim() || undefined,
          whatsapp: whatsapp.trim() || null,
          nickname: nickname.trim() || null,
          countryCode: countryCode.trim().toUpperCase() || null,
          age: parsedAge,
          baseRole,
          tierGrade,
          fixedPriceEnabled,
          newPassword: newPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Error guardando cambios del usuario");
        return;
      }

      toast.success(`Cuenta de "${displayName.trim()}" actualizada`);
      setEditingUser(null);
      void load();
    } finally {
      setSavingEdit(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.display_name.toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        (u.nickname ?? "").toLowerCase().includes(q) ||
        (u.whatsapp ?? "").toLowerCase().includes(q)
    );
  }, [users, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
            Gestor de Usuarios
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Administra roles, grados y edita los datos de cualquier cuenta cuando el usuario lo
            requiera.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nombre, correo o WhatsApp..."
            className="w-full rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2 pl-9 pr-4 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-base)] font-mono uppercase text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Rol Base</th>
              <th className="px-4 py-3">Grado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center font-mono text-[var(--ink-muted)]">
                  Cargando usuarios...
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center font-mono text-[var(--ink-muted)]">
                  No se encontraron usuarios.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => (
                <tr key={u.user_id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[var(--ink-primary)]">{u.display_name}</p>
                    <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                      {u.email || "Sin correo"}
                      {u.whatsapp ? ` · ${u.whatsapp}` : ""}
                      {u.nickname ? ` · @${u.nickname}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      defaultValue={u.base_role}
                      id={`role-${u.user_id}`}
                      className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-1 font-mono text-xs text-[var(--ink-primary)]"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      defaultValue={u.tier_grade}
                      id={`grade-${u.user_id}`}
                      className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-1 font-mono text-xs text-[var(--ink-primary)]"
                    >
                      {GRADES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <ActionButton
                        variant="hairline"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => {
                          const r = (
                            document.getElementById(`role-${u.user_id}`) as HTMLSelectElement
                          )?.value as ProfileRow["base_role"];
                          const g = (
                            document.getElementById(`grade-${u.user_id}`) as HTMLSelectElement
                          )?.value as ProfileRow["tier_grade"];
                          void quickUpdateRoleGrade(u, r, g);
                        }}
                      >
                        Aplicar
                      </ActionButton>
                      <button
                        type="button"
                        aria-label={`Editar datos de ${u.display_name}`}
                        title="Editar datos de la cuenta"
                        onClick={() => openEditModal(u)}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--accent-yellow)]/45 bg-[var(--accent-yellow)]/10 text-[var(--accent-yellow)] transition-[background-color,border-color,transform] duration-150 hover:border-[var(--accent-yellow)] hover:bg-[var(--accent-yellow)]/20 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal de Edición de Datos de la Cuenta */}
      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingUser(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[#121216] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <div>
                <h2 className="font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                  Editar Cuenta de Usuario
                </h2>
                <p className="font-mono text-xs text-[var(--accent-yellow)]">
                  {editingUser.display_name} {editingUser.email ? `· ${editingUser.email}` : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setEditingUser(null)}
                className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFullEdit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    Nombre completo *
                  </span>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    Correo electrónico
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    WhatsApp
                  </span>
                  <input
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+58 412 0000000"
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    Nickname
                  </span>
                  <input
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Apodo público"
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    País (código)
                  </span>
                  <input
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    placeholder="VE, MX, US..."
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs uppercase text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    Edad
                  </span>
                  <input
                    type="number"
                    min={13}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    Rol Base
                  </span>
                  <select
                    value={baseRole}
                    onChange={(e) => setBaseRole(e.target.value as ProfileRow["base_role"])}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    Grado / Rango
                  </span>
                  <select
                    value={tierGrade}
                    onChange={(e) => setTierGrade(e.target.value as ProfileRow["tier_grade"])}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[var(--surface-base)] px-3.5 py-2.5 text-xs text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={fixedPriceEnabled}
                  onChange={(e) => setFixedPriceEnabled(e.target.checked)}
                />
                <span>Precio fijo permanente habilitado para esta cuenta</span>
              </label>

              <label className="block space-y-1.5 rounded-xl border border-white/10 bg-[var(--surface-base)] p-3.5">
                <span className="block font-mono text-[11px] uppercase text-[var(--accent-yellow)]">
                  Cambiar contraseña (opcional — dejar vacío para no modificar)
                </span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres (solo si el usuario pidió restablecerla)"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <ActionButton variant="hairline" onClick={() => setEditingUser(null)}>
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="tactile" disabled={savingEdit}>
                  {savingEdit ? "Guardando..." : "Guardar Cambios"}
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
