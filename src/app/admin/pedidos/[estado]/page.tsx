import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AdminOrdersTable } from "@/components/admin/orders-table";

const VALID_SLUGS = new Set(["nuevos", "procesando", "finalizados", "rechazados", "todos"]);

export default async function AdminOrdersByStatusPage({
  params,
}: {
  params: Promise<{ estado: string }>;
}) {
  const { estado } = await params;
  if (!VALID_SLUGS.has(estado)) notFound();

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  return <AdminOrdersTable initialSlug={estado} initialOrders={data ?? []} />;
}
