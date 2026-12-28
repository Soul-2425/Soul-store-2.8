"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeDollarSign,
  Bell,
  Boxes,
  ChevronDown,
  Coins,
  Dices,
  FlaskConical,
  Headphones,
  Layers,
  LayoutDashboard,
  Loader2,
  Palette,
  Plug,
  QrCode,
  RefreshCw,
  Share2,
  ShoppingBag,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";

const ADMIN_LINKS = [
  { href: "/admin", label: "Resumen", icon: LayoutDashboard },
  { href: "/admin/pedidos/nuevos", label: "Gestión de Pedidos", icon: ShoppingBag },
  { href: "/admin/catalogo", label: "Catálogo", icon: Layers },
  { href: "/admin/precios", label: "Gestor de Precios", icon: BadgeDollarSign },
  { href: "/admin/stock", label: "Stock Digital", icon: Boxes },
  { href: "/admin/casino", label: "Casino", icon: Dices },
  { href: "/admin/monedas-virtuales", label: "Monedas Virtual", icon: Wallet },
  { href: "/admin/apis", label: "Centro de APIs", icon: Plug },
  { href: "/admin/monedas-pagos", label: "Monedas y Pagos", icon: Coins },
  { href: "/admin/p2p", label: "Sistema P2P (Suiche)", icon: RefreshCw },
  { href: "/admin/binance-pay", label: "Binance Pay", icon: QrCode },
  { href: "/admin/branding", label: "Branding", icon: Palette },
  { href: "/admin/redes-oficiales", label: "Redes Oficiales", icon: Share2 },
  { href: "/admin/cupones", label: "Cupones soul-", icon: Ticket },
  { href: "/admin/roles", label: "Gestor de Usuarios", icon: Users },
  { href: "/admin/notificaciones", label: "Notificaciones", icon: Bell },
  { href: "/admin/soporte", label: "Soporte", icon: Headphones },
  { href: "/admin/laboratorio", label: "Laboratorio", icon: FlaskConical },
];

export function AdminNav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    setPendingHref(null);
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    if (href.startsWith("/admin/pedidos")) return pathname.startsWith("/admin/pedidos");
    return pathname.startsWith(href);
  };

  const activeItem = ADMIN_LINKS.find((item) => isActive(item.href)) ?? ADMIN_LINKS[0];
  const ActiveIcon = activeItem.icon;

  return (
    <aside className="h-fit rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3">
      {/* Encabezado compacto en móvil (desplegable para no empujar el contenido hacia abajo) */}
      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-expanded={mobileOpen}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left lg:hidden"
      >
        <div className="flex items-center gap-2">
          <ActiveIcon className="h-4 w-4 text-[var(--accent-yellow)]" />
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--accent-yellow)]">
              Panel Admin
            </span>
            <span className="text-sm font-bold text-white">{activeItem.label}</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 font-mono text-[11px] text-[var(--ink-primary)]">
          <span>Menú</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${mobileOpen ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {/* Encabezado fijo en desktop */}
      <div className="mb-3 hidden border-b border-[var(--border-hairline)] px-2 pb-2 lg:block">
        <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--accent-yellow)]">
          Panel Admin
        </span>
      </div>

      {/* Lista de enlaces: siempre visible en desktop, colapsable en móvil */}
      <nav
        aria-label="Navegación del panel administrativo"
        className={`flex-col gap-1 ${mobileOpen ? "mt-3 flex border-t border-white/10 pt-3" : "hidden"} lg:mt-0 lg:flex lg:border-t-0 lg:pt-0`}
      >
        {ADMIN_LINKS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          const isPending = pendingHref === item.href && !active;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => {
                setMobileOpen(false);
                if (!active) setPendingHref(item.href);
              }}
              className={`flex items-center justify-between gap-2 rounded-[var(--radius-control)] px-2.5 py-2 text-xs font-medium transition-[background-color,color,transform] duration-100 active:scale-[0.98] ${
                active || isPending
                  ? "bg-[var(--accent-primary)]/20 font-bold text-white ring-1 ring-[var(--accent-yellow)]/45"
                  : "text-[var(--ink-muted)] hover:bg-[var(--surface-base)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Icon
                  className={`h-3.5 w-3.5 ${active || isPending ? "text-[var(--accent-yellow)]" : "text-[var(--accent-primary)]"}`}
                />
                <span>{item.label}</span>
              </span>
              {isPending && (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-yellow)]" />
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
