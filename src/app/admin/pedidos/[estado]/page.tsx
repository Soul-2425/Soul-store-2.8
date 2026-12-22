import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AdminOrdersTable } from "@/components/admin/orders-table";

const STATUS_MAP: Record<string, { dbStatus?: string; title: string }> = {
  nuevos: { dbStatus: "NEW_ORDER", title: "Nuevos" },
  procesando: { dbStatus: "PROCESSING", title: "Procesando" },
  finalizados: { dbStatus: "COMPLETED", title: "Finalizados" },
  rechazados: { dbStatus: "REJECTED", title: "Rechazados" },
  todos: { title: "Todos" },
};

export default async function AdminOrdersByStatusPage({
  params,
}: {
  params: Promise<{ estado: string }>;
}) {
  const { estado } = await params;
  const meta = STATUS_MAP[estado];
  if (!meta) notFound();

  const supabase = await createServerSupabaseClient();
  let query = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(100);
  if (meta.dbStatus) {
    query = query.eq("status", meta.dbStatus);
  }
  const { data } = await query;

  return <AdminOrdersTable title={meta.title} activeSlug={estado} initialOrders={data ?? []} />;
}
