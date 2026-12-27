"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, X } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type OrderRow = Database["public"]["Tables"]["orders"]["Row"];

const ORDER_TABS = [
  { slug: "nuevos", label: "Nuevos" },
  { slug: "procesando", label: "Procesando" },
  { slug: "finalizados", label: "Finalizados" },
  { slug: "rechazados", label: "Rechazados" },
  { slug: "todos", label: "Todos" },
] as const;

export function AdminOrdersTable({
  title,
  activeSlug,
  initialOrders,
}: {
  title: string;
  activeSlug: string;
  initialOrders: OrderRow[];
}) {
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders);
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [decryptedCreds, setDecryptedCreds] = useState<Record<string, unknown> | null>(null);
  const [loadingModal, setLoadingModal] = useState(false);

  const openInfoModal = async (order: OrderRow) => {
    setSelectedOrder(order);
    setReceiptUrl(null);
    setDecryptedCreds(null);
    setLoadingModal(true);
    try {
      const res = await fetch(`/api/orders/${order.order_number}`);
      if (res.ok) {
        const data = await res.json();
        setReceiptUrl(data.receiptSignedUrl ?? null);
        if (data.serviceCredentials && typeof data.serviceCredentials === "object") {
          setDecryptedCreds(data.serviceCredentials);
        }
      }
    } finally {
      setLoadingModal(false);
    }
  };

  const changeStatus = async (
    orderNumber: string,
    status: "NEW_ORDER" | "PROCESSING" | "COMPLETED" | "REJECTED",
    triggerAutoFulfillment = false
  ) => {
    const res = await fetch(`/api/orders/${orderNumber}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, triggerAutoFulfillment }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "No se pudo actualizar estado");
      return;
    }
    const nextStatus = data.fulfillment?.completed ? "COMPLETED" : status;
    setOrders((prev) =>
      prev.map((o) => (o.order_number === orderNumber ? { ...o, status: nextStatus } : o))
    );
    if (selectedOrder?.order_number === orderNumber) {
      setSelectedOrder({ ...selectedOrder, status: nextStatus });
    }
    toast.success(`Orden ${orderNumber} → ${nextStatus}`);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-4 border-b border-[var(--border-hairline)] pb-4">
        <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
          Gestión de Pedidos — {title}
        </h1>
        <nav aria-label="Estados de pedidos" className="flex flex-wrap gap-2">
          {ORDER_TABS.map((tab) => {
            const isActive = tab.slug === activeSlug;
            return (
              <Link
                key={tab.slug}
                href={`/admin/pedidos/${tab.slug}`}
                className={`rounded-[var(--radius-control)] border px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wide ${
                  isActive
                    ? "border-[var(--accent-yellow)] bg-[var(--accent-primary)] text-[var(--ink-primary)] shadow-[2px_2px_0_var(--accent-yellow)]"
                    : "border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:border-[var(--accent-yellow)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-base)] font-mono uppercase text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-3">Orden</th>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Correo</th>
              <th className="px-4 py-3">Pedido</th>
              <th className="px-4 py-3">Precio</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {orders.length > 0 ? (
              orders.map((order) => (
                <tr key={order.id} className="hover:bg-[var(--surface-base)]/50">
                  <td className="px-4 py-3 font-mono font-bold text-[var(--accent-yellow)]">
                    {order.order_number}
                  </td>
                  <td className="px-4 py-3 text-[var(--ink-primary)]">{order.customer_name}</td>
                  <td className="px-4 py-3 text-[var(--ink-muted)]">{order.customer_email}</td>
                  <td className="px-4 py-3 font-semibold text-[var(--ink-primary)]">
                    {order.product_name}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-[var(--accent-yellow)]">
                    {order.price} {order.currency_code}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] uppercase text-[var(--accent-pink)]">
                    {order.status}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <ActionButton
                      variant="hairline"
                      className="px-2.5 py-1 text-xs"
                      onClick={() => openInfoModal(order)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Información</span>
                    </ActionButton>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center font-mono text-[var(--ink-muted)]">
                  No hay pedidos en esta vista.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Aislado [ Información ] */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <div>
                <span className="font-mono text-xs text-[var(--accent-yellow)]">
                  {selectedOrder.order_number}
                </span>
                <h2 className="font-[var(--font-display)] text-2xl font-bold">
                  {selectedOrder.product_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
                <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Credenciales del Servicio
                </span>
                <pre className="mt-2 overflow-x-auto font-mono text-xs text-[var(--ink-primary)]">
                  {loadingModal
                    ? "Descifrando credenciales..."
                    : JSON.stringify(decryptedCreds ?? selectedOrder.service_credentials, null, 2)}
                </pre>
              </div>

              <div className="border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3">
                <span className="block font-mono text-xs uppercase text-[var(--accent-pink)]">
                  Comprobante Obligatorio (Signed URL)
                </span>
                {loadingModal ? (
                  <p className="mt-2 font-mono text-xs text-[var(--ink-muted)]">
                    Generando enlace seguro...
                  </p>
                ) : receiptUrl ? (
                  <a
                    href={receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block font-mono text-xs text-[var(--accent-yellow)] underline"
                  >
                    Abrir comprobante en nueva pestaña ({selectedOrder.payment_receipt_key})
                  </a>
                ) : (
                  <p className="mt-2 font-mono text-xs text-[var(--ink-muted)]">
                    Clave: {selectedOrder.payment_receipt_key}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <ActionButton
                  variant="highlight"
                  className="text-xs"
                  onClick={() => changeStatus(selectedOrder.order_number, "PROCESSING", true)}
                >
                  Aprobar y Auto-Entregar
                </ActionButton>
                <ActionButton
                  variant="tactile"
                  className="text-xs"
                  onClick={() => changeStatus(selectedOrder.order_number, "COMPLETED")}
                >
                  Marcar Completado
                </ActionButton>
                <ActionButton
                  variant="hairline"
                  className="text-xs"
                  onClick={() => changeStatus(selectedOrder.order_number, "REJECTED")}
                >
                  Rechazar
                </ActionButton>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
