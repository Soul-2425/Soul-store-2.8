import Link from "next/link";
import {
  Bell,
  Boxes,
  Coins,
  Dices,
  FlaskConical,
  Headphones,
  Layers,
  LayoutDashboard,
  Palette,
  Plug,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Ticket,
  Wallet,
} from "lucide-react";

const ADMIN_LINKS = [
  { href: "/admin", label: "Resumen", icon: LayoutDashboard },
  { href: "/admin/pedidos/nuevos", label: "Gestión de Pedidos", icon: ShoppingBag },
  { href: "/admin/catalogo", label: "Catálogo", icon: Layers },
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
  { href: "/admin/roles", label: "Roles y Precios", icon: ShieldCheck },
  { href: "/admin/notificaciones", label: "Notificaciones", icon: Bell },
  { href: "/admin/soporte", label: "Soporte", icon: Headphones },
  { href: "/admin/laboratorio", label: "Laboratorio", icon: FlaskConical },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[240px_1fr]">
      <aside className="h-fit border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3">
        <div className="mb-3 border-b border-[var(--border-hairline)] px-2 pb-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--accent-yellow)]">
            Panel Admin
          </span>
        </div>
        <nav className="flex flex-col gap-1">
          {ADMIN_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2 rounded-[var(--radius-control)] px-2.5 py-2 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-base)] hover:text-[var(--ink-primary)]"
              >
                <Icon className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
