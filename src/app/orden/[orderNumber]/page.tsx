import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { decryptSensitiveText } from "@/lib/security/encryption";
import { OrderTracker } from "@/components/orders/order-tracker";

export default async function OrderTrackingPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const supabase = await createServerSupabaseClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (!order) notFound();

  let deliveredPayload: string | null = null;
  if (order.delivered_payload_encrypted) {
    try {
      deliveredPayload = decryptSensitiveText(order.delivered_payload_encrypted);
    } catch {
      deliveredPayload = null;
    }
  }

  const sanitizedOrder = {
    ...order,
    api_response_log: null,
    service_credentials_encrypted: null,
    delivered_payload_encrypted: null,
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <OrderTracker initialOrder={sanitizedOrder} initialDeliveredPayload={deliveredPayload} />
      <div className="flex justify-between text-xs font-mono">
        <Link href="/" className="text-[var(--ink-muted)] hover:text-[var(--accent-yellow)]">
          ← Seguir comprando
        </Link>
        <Link href="/soporte" className="text-[var(--accent-pink)] hover:underline">
          ¿Necesitas ayuda con esta orden?
        </Link>
      </div>
    </main>
  );
}
