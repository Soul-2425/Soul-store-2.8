"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  Dices,
  Flame,
  Headphones,
  LogOut,
  Menu,
  Shield,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useCurrency } from "@/lib/context/currency-context";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { centsToSb } from "@/lib/casino/format";
import type { StoreBootstrapData } from "@/lib/data/store-bootstrap";

function SoulFlameLogo() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0 drop-shadow-[0_0_12px_rgba(255,45,85,0.55)]" aria-hidden="true">
      <defs>
        <linearGradient id="soulFlameGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFD24D" />
          <stop offset="48%" stopColor="#FF7A00" />
          <stop offset="100%" stopColor="#FF2D55" />
        </linearGradient>
      </defs>
      <path
        d="M21.5 4C18 11 11 14.5 11 23.2C11 29.8 15.6 35 21.8 35C27.9 35 32 30.1 32 23.8C32 18.4 28.8 14.2 26.2 11.4C26.4 14.8 24.4 17.1 22.8 18C23.8 13.5 23.4 8.2 21.5 4Z"
        fill="url(#soulFlameGrad)"
      />
      <path
        d="M20.6 18.5C18.2 21.3 16.5 23.4 16.5 26.4C16.5 29.5 18.6 31.8 21.4 31.8C24.2 31.8 26.1 29.6 26.1 26.7C26.1 24 24.6 21.9 22.8 20.4C22.6 22.2 21.6 23.2 20.7 23.6C21.1 21.9 21.1 20 20.6 18.5Z"
        fill="#FFF6E5"
        opacity="0.88"
      />
    </svg>
  );
}

export function StoreHeader({
  brandName,
  user,
  casinoPublico,
}: {
  brandName: string;
  user: StoreBootstrapData["user"];
  casinoPublico: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { currencies, selected, selectCurrency } = useCurrency();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
    { href: "/", label: "Tienda", icon: Flame },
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
          <SoulFlameLogo />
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
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-transform duration-150 ease-[var(--ease-press)] active:scale-[0.97] ${
                  active
                    ? "bg-[linear-gradient(90deg,#FF2D55_0%,#FFA800_100%)] text-white shadow-[0_4px_18px_rgba(255,45,85,0.42)]"
                    : "text-[#D1D4DC] hover:bg-white/5 hover:text-[#FFD24D]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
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
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-transform duration-150 ease-[var(--ease-press)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB72B] active:scale-95 ${
                  menuOpen
                    ? "border-[#FFD24D] bg-[linear-gradient(135deg,#FF2D55,#FFA800)] text-white shadow-[0_0_16px_rgba(255,183,43,0.45)]"
                    : "border-[#FFB72B]/55 bg-[rgba(255,183,43,0.08)] text-[#FFD24D] hover:border-[#FFD24D] hover:shadow-[0_0_14px_rgba(255,183,43,0.3)]"
                }`}
              >
                <User className="h-4 w-4" />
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
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-full px-3.5 py-2 text-[#E2E4E9] hover:bg-white/5 hover:text-[#FFD24D]"
                    >
                      <User className="h-3.5 w-3.5 text-[#FFB72B]" />
                      <span>Mi Perfil</span>
                    </Link>

                    {isStaff && (
                      <Link
                        href="/admin"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-full px-3.5 py-2 text-[#FF5E7E] hover:bg-white/5"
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
