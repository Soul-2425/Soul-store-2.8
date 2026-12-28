"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  FileImage,
  KeyRound,
  Loader2,
  Package,
  User,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type OrderRow = Database["public"]["Tables"]["orders"]["Row"];

interface CustomerProfileInfo {
  whatsapp: string | null;
  nickname: string | null;
  base_role: string;
  tier_grade: string;
}

const ORDER_TABS = [
  { slug: "nuevos", label: "Nuevos" },
  { slug: "procesando", label: "Procesando" },
  { slug: "finalizados", label: "Finalizados" },
  { slug: "rechazados", label: "Rechazados" },
  { slug: "todos", label: "Todos" },
] as const;

const STATUS_META: Record<string, { label: string; cls: string }> = {
  NEW_ORDER: {
    label: "Nuevo",
    cls: "border-[#FFB72B]/45 bg-[#FFB72B]/15 text-[#FFD24D]",
  },
  PROCESSING: {
    label: "Procesando",
    cls: "border-sky-400/45 bg-sky-500/15 text-sky-300",
  },
  COMPLETED: {
    label: "Completado",
    cls: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300",
  },
  REJECTED: {
    label: "Rechazado",
    cls: "border-red-400/45 bg-red-500/15 text-red-300",
  },
};

function formatFieldLabel(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

function formatDate24h(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-VE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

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
  const [customerProfile, setCustomerProfile] = useState<CustomerProfileInfo | null>(null);
  const [loadingModal, setLoadingModal] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [receiptLoadError, setReceiptLoadError] = useState(false);

  useEffect(() => {
    if (!selectedOrder) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedOrder(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedOrder]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success("Copiado al portapapeles");
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  const openInfoModal = async (order: OrderRow) => {
    setSelectedOrder(order);
    setReceiptUrl(null);
    setDecryptedCreds(null);
    setCustomerProfile(null);
    setReceiptLoadError(false);
    setLoadingModal(true);
    try {
      const res = await fetch(`/api/orders/${order.order_number}`);
      if (res.ok) {
        const data = await res.json();
        setReceiptUrl(data.receiptSignedUrl ?? null);
        if (data.serviceCredentials && typeof data.serviceCredentials === "object") {
          setDecryptedCreds(data.serviceCredentials);
        }
        if (data.customerProfile) {
          setCustomerProfile(data.customerProfile);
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
    setUpdatingStatus(`${status}:${triggerAutoFulfillment}`);
    try {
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
      toast.success(`Orden ${orderNumber} → ${STATUS_META[nextStatus]?.label ?? nextStatus}`);
    } finally {
      setUpdatingStatus(null);
    }
  };

  const credsObject: Record<string, unknown> =
    decryptedCreds ??
    (selectedOrder?.service_credentials &&
    typeof selectedOrder.service_credentials === "object" &&
    !Array.isArray(selectedOrder.service_credentials)
      ? (selectedOrder.service_credentials as Record<string, unknown>)
      : {});

  const credEntries = Object.entries(credsObject).filter(
    ([, v]) => v !== null && v !== undefined && String(v).trim() !== ""
  );

  const isWalletOrder = Boolean(
    selectedOrder &&
      (selectedOrder.payment_method === "WALLET_BALANCE" ||
        selectedOrder.payment_receipt_key?.startsWith("WALLET"))
  );

  const selectedStatusMeta = selectedOrder
    ? STATUS_META[selectedOrder.status] ?? {
        label: selectedOrder.status,
        cls: "border-white/15 bg-white/5 text-white",
      }
    : null;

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
              orders.map((order) => {
                const st = STATUS_META[order.status] ?? {
                  label: order.status,
                  cls: "border-white/15 bg-white/5 text-white",
                };
                return (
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
                      {Number(order.price).toFixed(2)} {order.currency_code}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${st.cls}`}
                      >
                        {st.label}
                      </span>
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
                );
              })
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

      {/* Modal Limpio de Información del Pedido */}
      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detalle de orden ${selectedOrder.order_number}`}
          onClick={() => setSelectedOrder(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-white/15 bg-[#121216] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            {/* Cabecera fija */}
            <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-[#17171d] px-6 py-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#FFD24D]">
                    {selectedOrder.order_number}
                  </span>
                  {selectedStatusMeta && (
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${selectedStatusMeta.cls}`}
                    >
                      {selectedStatusMeta.label}
                    </span>
                  )}
                  <span className="font-mono text-[11px] tabular-nums text-[#A0A5B5]">
                    {formatDate24h(selectedOrder.created_at)}
                  </span>
                </div>
                <h2 className="truncate font-[var(--font-display)] text-xl font-bold text-white sm:text-2xl">
                  {selectedOrder.product_name}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Cerrar ventana"
                onClick={() => setSelectedOrder(null)}
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#A0A5B5] hover:border-white/25 hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB72B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Cuerpo scrollable */}
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* 1. Grid: Información del Usuario + Resumen del Pedido */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* Tarjeta Usuario */}
                <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0d0d11] p-4">
                  <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                    <User className="h-4 w-4 text-[#FFB72B]" />
                    <h3 className="font-mono text-xs font-bold uppercase tracking-wide text-white">
                      Información del Cliente
                    </h3>
                  </div>

                  <dl className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A0A5B5]">Nombre</dt>
                      <dd className="font-semibold text-white">{selectedOrder.customer_name}</dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A0A5B5]">Correo</dt>
                      <dd className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-mono text-[#E2E4E9]">
                          {selectedOrder.customer_email}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy("email", selectedOrder.customer_email)}
                          className="shrink-0 cursor-pointer text-[#FFB72B] hover:text-[#FFD24D]"
                          title="Copiar correo"
                        >
                          {copiedKey === "email" ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </dd>
                    </div>

                    {customerProfile?.whatsapp && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#A0A5B5]">WhatsApp</dt>
                        <dd className="flex items-center gap-1.5 font-mono text-emerald-300">
                          <span>{customerProfile.whatsapp}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy("whatsapp", customerProfile.whatsapp!)}
                            className="cursor-pointer text-[#FFB72B] hover:text-[#FFD24D]"
                            title="Copiar WhatsApp"
                          >
                            {copiedKey === "whatsapp" ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </dd>
                      </div>
                    )}

                    {customerProfile?.nickname && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#A0A5B5]">Nickname</dt>
                        <dd className="font-mono text-[#E2E4E9]">@{customerProfile.nickname}</dd>
                      </div>
                    )}

                    {customerProfile && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#A0A5B5]">Rango</dt>
                        <dd className="rounded-full border border-[#FFB72B]/35 bg-[#FFB72B]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FFD24D]">
                          {customerProfile.base_role} · {customerProfile.tier_grade}
                        </dd>
                      </div>
                    )}
                  </dl>
                </section>

                {/* Tarjeta Pedido */}
                <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0d0d11] p-4">
                  <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                    <Package className="h-4 w-4 text-[#FF2D55]" />
                    <h3 className="font-mono text-xs font-bold uppercase tracking-wide text-white">
                      Datos del Pedido
                    </h3>
                  </div>

                  <dl className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A0A5B5]">Total pagado</dt>
                      <dd className="font-mono text-sm font-bold tabular-nums text-[#FFD24D]">
                        {Number(selectedOrder.price).toFixed(2)} {selectedOrder.currency_code}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A0A5B5]">Equivalente USD</dt>
                      <dd className="font-mono tabular-nums text-[#E2E4E9]">
                        ${Number(selectedOrder.unit_price_usd).toFixed(2)} USD
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A0A5B5]">Método de pago</dt>
                      <dd className="inline-flex items-center gap-1.5 font-semibold text-white">
                        {isWalletOrder ? (
                          <>
                            <Wallet className="h-3.5 w-3.5 text-[#FFB72B]" />
                            <span>Saldo de Cuenta</span>
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-3.5 w-3.5 text-[#FFB72B]" />
                            <span>{selectedOrder.payment_method}</span>
                          </>
                        )}
                      </dd>
                    </div>

                    {selectedOrder.payment_reference && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#A0A5B5]">Referencia</dt>
                        <dd className="flex items-center gap-1.5 font-mono text-[#E2E4E9]">
                          <span>{selectedOrder.payment_reference}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy("ref", selectedOrder.payment_reference!)}
                            className="cursor-pointer text-[#FFB72B] hover:text-[#FFD24D]"
                            title="Copiar referencia"
                          >
                            {copiedKey === "ref" ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </dd>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#A0A5B5]">País</dt>
                      <dd className="font-mono text-[#E2E4E9]">{selectedOrder.country_code}</dd>
                    </div>
                  </dl>
                </section>
              </div>

              {/* 2. Datos del Servicio (sin JSON crudo, con copiar en 1 clic) */}
              <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0d0d11] p-4">
                <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                  <KeyRound className="h-4 w-4 text-[#FFB72B]" />
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wide text-white">
                    Datos del Servicio enviados por el cliente
                  </h3>
                </div>

                {loadingModal ? (
                  <div className="flex items-center gap-2 py-2 font-mono text-xs text-[#A0A5B5]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFB72B]" />
                    <span>Cargando datos del servicio...</span>
                  </div>
                ) : credEntries.length > 0 ? (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {credEntries.map(([key, val]) => {
                      const strVal = typeof val === "object" ? JSON.stringify(val) : String(val);
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#15151b] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <span className="block font-mono text-[10px] uppercase text-[#A0A5B5]">
                              {formatFieldLabel(key)}
                            </span>
                            <span className="block truncate font-mono text-sm font-bold text-white">
                              {strVal}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(`cred:${key}`, strVal)}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#FFB72B]/35 bg-[#FFB72B]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FFD24D] hover:bg-[#FFB72B]/20 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB72B]"
                          >
                            {copiedKey === `cred:${key}` ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copiar</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="font-mono text-xs text-[#A0A5B5]">
                    Este pedido no registró campos adicionales de servicio.
                  </p>
                )}
              </section>

              {/* 3. Comprobante de Pago (Vista previa directa de imagen) */}
              <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0d0d11] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <FileImage className="h-4 w-4 text-[#FF2D55]" />
                    <h3 className="font-mono text-xs font-bold uppercase tracking-wide text-white">
                      Comprobante de Pago
                    </h3>
                  </div>

                  {receiptUrl && (
                    <a
                      href={receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#FFB72B]/40 bg-[#FFB72B]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#FFD24D] hover:bg-[#FFB72B]/20"
                    >
                      <span>Abrir en tamaño completo</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                {isWalletOrder ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-[#FFB72B]/30 bg-[#FFB72B]/10 px-4 py-3 text-xs text-[#FFD24D]">
                    <Wallet className="h-4 w-4 shrink-0" />
                    <span>
                      Pagado directamente con <strong>Saldo de Cuenta (Soul Coins)</strong> — no requiere captura de pago.
                    </span>
                  </div>
                ) : loadingModal ? (
                  <div className="flex h-44 items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/40 font-mono text-xs text-[#A0A5B5]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#FFB72B]" />
                    <span>Cargando comprobante...</span>
                  </div>
                ) : receiptUrl && !receiptLoadError ? (
                  <a
                    href={receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block overflow-hidden rounded-xl border border-white/15 bg-black/60"
                    title="Clic para abrir el comprobante en tamaño completo"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={receiptUrl}
                      alt={`Comprobante de orden ${selectedOrder.order_number}`}
                      onError={() => setReceiptLoadError(true)}
                      className="mx-auto max-h-[420px] w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                    />
                  </a>
                ) : (
                  <div className="rounded-xl border border-dashed border-white/15 bg-black/30 p-4 text-xs text-[#A0A5B5]">
                    {receiptUrl ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>No se pudo previsualizar la imagen aquí.</span>
                        <a
                          href={receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono font-semibold text-[#FFD24D] underline"
                        >
                          Abrir comprobante
                        </a>
                      </div>
                    ) : (
                      <span>No se pudo generar el enlace del comprobante para este pedido.</span>
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* Pie fijo con acciones */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#17171d] px-6 py-4">
              <div className="flex flex-wrap gap-2">
                <ActionButton
                  variant="highlight"
                  disabled={Boolean(updatingStatus)}
                  className="text-xs"
                  onClick={() => changeStatus(selectedOrder.order_number, "PROCESSING", true)}
                >
                  {updatingStatus === "PROCESSING:true"
                    ? "Procesando..."
                    : "Aprobar y Auto-Entregar"}
                </ActionButton>
                <ActionButton
                  variant="tactile"
                  disabled={Boolean(updatingStatus)}
                  className="text-xs"
                  onClick={() => changeStatus(selectedOrder.order_number, "COMPLETED")}
                >
                  {updatingStatus === "COMPLETED:false" ? "Guardando..." : "Marcar Completado"}
                </ActionButton>
                <ActionButton
                  variant="hairline"
                  disabled={Boolean(updatingStatus)}
                  className="text-xs"
                  onClick={() => changeStatus(selectedOrder.order_number, "REJECTED")}
                >
                  {updatingStatus === "REJECTED:false" ? "Rechazando..." : "Rechazar"}
                </ActionButton>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="cursor-pointer rounded-full border border-white/15 px-4 py-2 font-mono text-xs text-[#A0A5B5] hover:border-white/30 hover:text-white active:scale-95"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
