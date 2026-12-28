"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  Dices,
  Eye,
  Headphones,
  Loader2,
  LogOut,
  Menu,
  RotateCcw,
  Shield,
  Store,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useCurrency } from "@/lib/context/currency-context";
import {
  PREVIEW_GRADES,
  PREVIEW_ROLES,
  useAdminPricePreview,
} from "@/lib/context/admin-price-preview-context";
import type { PricingGrade, PricingRole } from "@/lib/pricing/engine";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { centsToSb } from "@/lib/casino/format";
import type { StoreBootstrapData } from "@/lib/data/store-bootstrap";

export function StoreHeader({
  brandName,
  logoUrl,
  user,
  casinoPublico,
}: {
  brandName: string;
  logoUrl?: string | null;
  user: StoreBootstrapData["user"];
  casinoPublico: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { currencies, selected, selectCurrency } = useCurrency();
  const {
    previewRole,
    previewGrade,
    isCustomPreview,
    setPreviewRole,
    setPreviewGrade,
    resetPreview,
  } = useAdminPricePreview();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const isStaff = Boolean(user && ["SUPER_ADMIN", "MODERATOR"].includes(user.baseRole));
  const showCasinoLink = casinoPublico;
  const totalSbCents = (user?.soulBitsCents ?? 0) + (user?.soulBitsBonoCents ?? 0);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
    setPendingHref(null);
  }, [pathname]);

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileNavOpen(false);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
    router.push("/");
  };

  const navItems = [
    { href: "/", label: "Tienda", icon: Store },
    ...(showCasinoLink
      ? [
          {
            href: "/casino",
            label: "Casino Soul",
            icon: Dices,
          },
        ]
      : []),
    { href: "/comunidad", label: "Comunidad", icon: Users },
    { href: "/billetera", label: "Billetera", icon: Wallet },
    { href: "/notificaciones", label: "Alertas", icon: Bell },
    { href: "/soporte", label: "Soporte", icon: Headphones },
  ];

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-full border border-white/10 bg-[rgba(16,16,20,0.78)] px-4 py-2.5 shadow-[0_10px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:px-5">
        {/* Filamento luminoso superior rojo-oro */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[1px] bg-[linear-gradient(90deg,transparent_0%,rgba(255,45,85,0.65)_30%,rgba(255,183,43,0.65)_70%,transparent_100%)]"
        />

        {/* Logo Izquierda */}
        <Link href="/" className="flex items-center gap-2.5">
          {logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={brandName}
              className="h-9 w-auto max-w-[140px] shrink-0 rounded-lg object-contain"
            />
          )}
          <div className="leading-tight">
            <span className="block font-[var(--font-sans)] text-[15px] font-bold tracking-tight text-white">
              {brandName}
            </span>
            <span className="hidden font-mono text-[9px] uppercase tracking-[0.22em] text-[#FFB72B] sm:block">
              Servicios Digitales
            </span>
          </div>
        </Link>

        {/* Menú Central Desktop (Pills) */}
        <nav aria-label="Navegación principal" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const isPending = pendingHref === item.href && !active;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (!active) setPendingHref(item.href);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-transform duration-100 ease-[var(--ease-press)] active:scale-[0.96] ${
                  active || isPending
                    ? "bg-[linear-gradient(90deg,#FF2D55_0%,#FFA800_100%)] text-white shadow-[0_4px_18px_rgba(255,45,85,0.42)]"
                    : "text-[#D1D4DC] hover:bg-white/5 hover:text-[#FFD24D]"
                }`}
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Icon className="h-3.5 w-3.5" />
                )}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Controles Derecha (VES ▼ + Avatar Circular Oro + Hamburguesa Móvil) */}
        <div className="flex items-center gap-2">
          <select
            aria-label="Seleccionar moneda"
            value={selected.code}
            onChange={(e) => selectCurrency(e.target.value)}
            className="h-9 cursor-pointer rounded-full border border-white/15 bg-[rgba(24,24,30,0.85)] px-3.5 font-mono text-xs font-semibold text-[#E2E4E9] hover:border-[#FFB72B]/60 focus:border-[#FFB72B] focus:outline-none"
          >
            {currencies.map((c) => (
              <option key={c.id} value={c.code} className="bg-[#141418] text-white">
                {c.code}
              </option>
            ))}
          </select>

          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-label="Abrir menú de perfil"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-transform duration-150 ease-[var(--ease-press)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB72B] active:scale-95 ${
                  menuOpen
                    ? "border-[#FFD24D] bg-[linear-gradient(135deg,#FF2D55,#FFA800)] text-white shadow-[0_0_16px_rgba(255,183,43,0.45)]"
                    : "border-[#FFB72B]/55 bg-[rgba(255,183,43,0.08)] text-[#FFD24D] hover:border-[#FFD24D] hover:shadow-[0_0_14px_rgba(255,183,43,0.3)]"
                }`}
              >
                <User className="h-4 w-4" />
                {isStaff && isCustomPreview && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-[#0a0a0c] bg-[#FFB72B]"
                  />
                )}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="soul-card absolute right-0 top-full z-50 mt-3 w-72 overflow-hidden bg-[rgba(16,16,22,0.95)] p-1 shadow-[0_18px_50px_rgba(0,0,0,0.75)]"
                >
                  <div className="space-y-2.5 border-b border-white/10 p-3.5">
                    <div>
                      <p className="truncate text-sm font-bold text-white">{user.displayName}</p>
                      <p className="truncate font-mono text-[11px] text-[#A0A5B5]">{user.email}</p>
                    </div>

                    <div className="flex items-center justify-between rounded-full border border-[#FFB72B]/30 bg-black/40 px-3 py-1.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#A0A5B5]">
                        <Award className="h-3.5 w-3.5 text-[#FFB72B]" />
                        <span>Rango</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#FFD24D]">
                        {user.baseRole} · {user.tierGrade}
                      </span>
                    </div>

                    {isStaff && (
                      <div className="space-y-2 rounded-2xl border border-[#FFB72B]/35 bg-[#FFB72B]/[0.06] p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-[#FFD24D]">
                            <Eye className="h-3 w-3 shrink-0" />
                            <span>Ver precios como</span>
                          </span>
                          {isCustomPreview && (
                            <button
                              type="button"
                              title="Volver a tu rango real de administrador"
                              onClick={() => {
                                resetPreview();
                                router.refresh();
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#FFB72B] hover:bg-white/10 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB72B]"
                            >
                              <RotateCcw className="h-2.5 w-2.5" />
                              <span>Mi rango</span>
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            aria-label="Simular rol de precios"
                            value={previewRole}
                            onChange={(e) => {
                              setPreviewRole(e.target.value as PricingRole);
                              router.refresh();
                            }}
                            className="h-8 w-full cursor-pointer rounded-full border border-white/15 bg-[#121216] px-2.5 font-mono text-[11px] font-semibold text-white hover:border-[#FFB72B]/60 focus:border-[#FFB72B] focus:outline-none"
                          >
                            {PREVIEW_ROLES.map((r) => (
                              <option key={r.code} value={r.code} className="bg-[#121216] text-white">
                                {r.label}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Simular grado de precios"
                            value={previewGrade}
                            onChange={(e) => {
                              setPreviewGrade(e.target.value as PricingGrade);
                              router.refresh();
                            }}
                            className="h-8 w-full cursor-pointer rounded-full border border-[#FFB72B]/40 bg-[#121216] px-2.5 font-mono text-[11px] font-semibold text-[#FFD24D] hover:border-[#FFD24D] focus:border-[#FFD24D] focus:outline-none"
                          >
                            {PREVIEW_GRADES.map((g) => (
                              <option key={g.code} value={g.code} className="bg-[#121216] text-white">
                                {g.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                      <div className="rounded-2xl border border-white/10 bg-black/40 px-2.5 py-2">
                        <span className="block text-[9px] uppercase text-[#A0A5B5]">
                          Soul Coins
                        </span>
                        <span className="font-bold text-white">
                          {user.soulCoinsUsd.toFixed(2)} SC
                        </span>
                      </div>
                      <div className="rounded-2xl border border-[#FFB72B]/25 bg-black/40 px-2.5 py-2">
                        <span className="block text-[9px] uppercase text-[#A0A5B5]">
                          Soul Bits
                        </span>
                        <span className="font-bold text-[#FFD24D]">
                          {centsToSb(totalSbCents).toFixed(2)} SB
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col p-1.5 text-xs font-semibold">
                    <Link
                      href="/perfil"
                      prefetch={true}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-full px-3.5 py-2 text-[#E2E4E9] hover:bg-white/5 hover:text-[#FFD24D] active:scale-[0.98]"
                    >
                      <User className="h-3.5 w-3.5 text-[#FFB72B]" />
                      <span>Mi Perfil</span>
                    </Link>

                    {isStaff && (
                      <Link
                        href="/admin"
                        prefetch={true}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-full px-3.5 py-2 text-[#FF5E7E] hover:bg-white/5 active:scale-[0.98]"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        <span>Panel Admin</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="mt-1 flex cursor-pointer items-center gap-2 rounded-full border-t border-white/10 px-3.5 py-2 pt-2.5 text-left text-[#A0A5B5] hover:bg-white/5 hover:text-[#FF2D55]"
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
              <ActionButton variant="tactile" className="h-9 px-4 py-0 text-xs">
                Entrar
              </ActionButton>
            </Link>
          )}

          {/* Hamburguesa Móvil */}
          <button
            type="button"
            aria-label={mobileNavOpen ? "Cerrar menú" : "Abrir menú de navegación"}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:border-[#FFB72B] hover:text-[#FFD24D] lg:hidden"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Menú Desplegable Móvil */}
      {mobileNavOpen && (
        <nav
          aria-label="Menú móvil"
          className="soul-card mx-auto mt-2 max-w-7xl p-3 lg:hidden"
        >
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold ${
                    active
                      ? "bg-[linear-gradient(90deg,#FF2D55_0%,#FFA800_100%)] text-white"
                      : "text-[#E2E4E9] hover:bg-white/5 hover:text-[#FFD24D]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
