import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NotificationsClient } from "@/components/whatsapp/notifications-client";
import { PushEnableBanner } from "@/components/whatsapp/push-enable-banner";
import { ActionButton } from "@/components/ui/action-button";

export default async function NotificacionesPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-[var(--font-display)] text-3xl font-bold">Notificaciones</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Inicia sesión para ver tus alertas en tiempo real tipo WhatsApp.
        </p>
        <Link href="/login">
          <ActionButton variant="tactile">Iniciar Sesión</ActionButton>
        </Link>
      </main>
    );
  }

  const { data } = await supabase
    .from("notification_messages")
    .select("*")
    .eq("recipient_id", user.id)
    .order("created_at", { ascending: false })
    .limit(60);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-10 sm:px-6">
      <PushEnableBanner />
      <NotificationsClient userId={user.id} initialItems={data ?? []} />
    </main>
  );
}
