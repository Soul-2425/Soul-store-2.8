"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  Flame,
  Globe,
  Headphones,
  LogOut,
  Shield,
  User,
  Users,
  Wallet,
} from "lucide-react";
import { useCurrency } from "@/lib/context/currency-context";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { StoreBootstrapData } from "@/lib/data/store-bootstrap";

export function StoreHeader({
  brandName,
  user,
}: {
  brandName: string;
  user: StoreBootstrapData["user"];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { currencies, selected, selectCurrency } = useCurrency();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isStaff = Boolean(user && ["SUPER_ADMIN", "MODERATOR"].includes(user.baseRole));

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
    router.push("/");
  };

  const navItems = [
    { href: "/", label: "Tienda", icon: Flame },
    { href: "/comunidad", label: "Comunidad", icon: Users },
    { href: "/billetera", label: "Billetera", icon: Wallet },
    { href: "/notificaciones", label: "Alertas", icon: Bell },
    { href: "/soporte", label: "Soporte", icon: Headphones },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--surface-base)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center border border-[var(--border-strong)] bg-[var(--accent-primary)] font-[var(--font-display)] text-lg font-bold text-[var(--ink-primary)] shadow-[2px_2px_0_var(--accent-yellow)]">
            S
          </span>
          <div className="leading-none">
            <span className="block font-[var(--font-display)] text-lg font-bold tracking-tight text-[var(--ink-primary)]">
              {brandName}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-yellow)]">
              Servicios Digitales
            </span>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide ${
                  active
                    ? "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--ink-primary)]"
                    : "border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {/* Selector Global País / Moneda */}
          <label className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]">
            <Globe className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
            <select
              aria-label="Seleccionar moneda y país"
              value={selected.code}
              onChange={(e) => selectCurrency(e.target.value)}
              className="bg-transparent font-mono text-xs font-semibold text-[var(--ink-primary)] focus:outline-none"
            >
              {currencies.map((c) => (
                <option key={c.id} value={c.code} className="bg-[#141418] text-[#fafafa]">
                  {c.flag_emoji ?? ""} {c.code} · {c.country_code}
                </option>
              ))}
            </select>
          </label>

          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-label="Abrir menú de perfil"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border transition-transform duration-150 ease-[var(--ease-press)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] active:translate-y-[1px] ${
                  menuOpen
                    ? "border-[var(--accent-yellow)] bg-[var(--accent-primary)] text-[var(--ink-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)]"
                }`}
              >
                <User className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 border border-[var(--border-strong)] bg-[var(--surface-elevated)] shadow-[4px_4px_0_var(--ink-inverse)]"
                >
                  {/* Encabezado: Nombre + Correo + Rango */}
                  <div className="border-b border-[var(--border-hairline)] p-3.5">
                    <p className="truncate text-sm font-bold text-[var(--ink-primary)]">
                      {user.displayName}
                    </p>
                    <p className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                      {user.email}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-base)] px-2.5 py-1.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                        <Award className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
                        <span>Rango</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[var(--accent-yellow)]">
                        {user.baseRole} · {user.tierGrade}
                      </span>
                    </div>
                  </div>

                  {/* Opciones */}
                  <div className="flex flex-col p-1.5 text-xs font-semibold">
                    <Link
                      href="/perfil"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-[var(--ink-primary)] hover:bg-[var(--surface-base)] hover:text-[var(--accent-yellow)]"
                    >
                      <User className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
                      <span>Mi Perfil</span>
                    </Link>

                    {isStaff && (
                      <Link
                        href="/admin"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-[var(--accent-pink)] hover:bg-[var(--surface-base)]"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        <span>Panel Admin</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="mt-1 flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border-t border-[var(--border-hairline)] px-3 py-2 pt-2.5 text-left text-[var(--ink-muted)] hover:bg-[var(--surface-base)] hover:text-[var(--accent-primary)]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Cerrar Sesión</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link href="/login">
              <ActionButton variant="tactile" className="px-3 py-1.5 text-xs">
                Entrar
              </ActionButton>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
