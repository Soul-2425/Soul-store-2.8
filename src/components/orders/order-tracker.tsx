"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/types/database.types";

type OrderRow = Database["public"]["Tables"]["orders"]["Row"];

export function OrderTracker({
  initialOrder,
  initialDeliveredPayload,
}: {
  initialOrder: OrderRow;
  initialDeliveredPayload: string | null;
}) {
  const [order, setOrder] = useState<OrderRow>(initialOrder);
  const [deliveredPayload, setDeliveredPayload] = useState<string | null>(
    initialDeliveredPayload
  );

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`order-${order.order_number}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `order_number=eq.${order.order_number}`,
        },
        async (payload) => {
          const next = payload.new as OrderRow;
          setOrder(next);
          if (next.status === "COMPLETED") {
            const res = await fetch(`/api/orders/${next.order_number}`);
            if (res.ok) {
              const data = await res.json();
              setDeliveredPayload(data.deliveredPayload ?? null);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [order.order_number]);

  const statusMeta = {
    NEW_ORDER: {
      label: "Pedido Recibido — Validando Pago",
      icon: Clock,
      color: "text-[var(--accent-yellow)] border-[var(--accent-yellow)]",
    },
    PROCESSING: {
      label: "Pago Verificado — Procesando Entrega",
      icon: Loader2,
      color: "text-[var(--accent-pink)] border-[var(--accent-pink)]",
    },
    COMPLETED: {
      label: "Orden Completada y Entregada",
      icon: CheckCircle2,
      color: "text-emerald-400 border-emerald-400",
    },
    REJECTED: {
      label: "Orden Rechazada",
      icon: XCircle,
      color: "text-[var(--accent-primary)] border-[var(--accent-primary)]",
    },
  }[order.status as "NEW_ORDER" | "PROCESSING" | "COMPLETED" | "REJECTED"];

  const Icon = statusMeta.icon;

  return (
    <div className="space-y-6 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
            Seguimiento en Tiempo Real
          </span>
          <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
            {order.order_number}
          </h1>
        </div>
        <div
          className={`inline-flex items-center gap-2 border px-3 py-1.5 font-mono text-xs font-bold uppercase ${statusMeta.color}`}
        >
          <Icon className={`h-4 w-4 ${order.status === "PROCESSING" ? "animate-spin" : ""}`} />
          <span>{statusMeta.label}</span>
        </div>
      </div>

      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
          <dt className="font-mono text-xs uppercase text-[var(--ink-muted)]">Producto</dt>
          <dd className="mt-1 font-semibold text-[var(--ink-primary)]">{order.product_name}</dd>
        </div>
        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
          <dt className="font-mono text-xs uppercase text-[var(--ink-muted)]">Total Pagado</dt>
          <dd className="mt-1 font-mono font-bold tabular-nums text-[var(--accent-yellow)]">
            {order.price} {order.currency_code}
          </dd>
        </div>
        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
          <dt className="font-mono text-xs uppercase text-[var(--ink-muted)]">Método de Pago</dt>
          <dd className="mt-1 text-[var(--ink-primary)]">{order.payment_method}</dd>
        </div>
        <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
          <dt className="font-mono text-xs uppercase text-[var(--ink-muted)]">Cliente</dt>
          <dd className="mt-1 text-[var(--ink-primary)]">
            {order.customer_name} ({order.customer_email})
          </dd>
        </div>
      </dl>

      {deliveredPayload && (
        <div className="border border-[var(--accent-yellow)] bg-[var(--surface-base)] p-4">
          <span className="block font-mono text-xs uppercase text-[var(--accent-yellow)]">
            Producto / Código Entregado
          </span>
          <pre className="mt-2 overflow-x-auto font-mono text-sm text-[var(--ink-primary)]">
            {deliveredPayload}
          </pre>
        </div>
      )}
    </div>
  );
}
