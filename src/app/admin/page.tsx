import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AdminDashboardPage() {
  const supabase = await createServerSupabaseClient();

  const [
    { count: newOrders },
    { count: availableStock },
    { count: openTickets },
    { data: p2p },
    { data: binance },
  ] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "NEW_ORDER"),
    supabase.from("stock_items").select("id", { count: "exact", head: true }).eq("status", "AVAILABLE"),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "OPEN"),
    supabase.from("p2p_price_config").select("*").eq("id", 1).maybeSingle(),
    supabase.from("binance_pay_config").select("is_enabled").eq("id", 1).maybeSingle(),
  ]);

  const cards = [
    { label: "Pedidos Nuevos", value: String(newOrders ?? 0), href: "/admin/pedidos/nuevos" },
    { label: "Stock Disponible", value: String(availableStock ?? 0), href: "/admin/stock" },
    { label: "Tickets Abiertos", value: String(openTickets ?? 0), href: "/admin/soporte" },
    {
      label: "Suiche P2P",
      value: p2p?.modo_automatico ? "AUTO ON" : "MANUAL",
      href: "/admin/p2p",
    },
    {
      label: "Binance Pay",
      value: binance?.is_enabled ? "ACTIVO" : "BLOQUEADO (FASE FINAL)",
      href: "/admin/binance-pay",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <span className="font-mono text-xs uppercase text-[var(--accent-pink)]">
          Control Central
        </span>
        <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
          Panel Administrativo Soul store v2.8
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 hover:border-[var(--accent-yellow)]"
          >
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">{c.label}</span>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--accent-yellow)]">
              {c.value}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
