"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing, Send } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/ui/action-button";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushEnableBanner() {
  const [supported, setSupported] = useState<boolean>(true);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [testing, setTesting] = useState<boolean>(false);

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

  useEffect(() => {
    const ok =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setSupported(ok);
    if (!ok) return;

    setPermission(Notification.permission);

    navigator.serviceWorker
      .getRegistration("/sw.js")
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => {
        if (sub) setSubscribed(true);
      })
      .catch(() => {});
  }, []);

  const handleEnable = async () => {
    if (!supported) {
      toast.error(
        "En iPhone/iPad primero agrega Soul Store a tu pantalla de inicio (Compartir → Agregar a inicio) y ábrela desde ahí.",
      );
      return;
    }
    if (!vapidPublicKey) {
      toast.error("Falta configurar NEXT_PUBLIC_VAPID_PUBLIC_KEY en el servidor.");
      return;
    }

    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        toast.error("Debes permitir las notificaciones en el navegador para recibirlas en tu teléfono.");
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar la suscripción");

      setSubscribed(true);
      toast.success("Notificaciones Push activadas en este dispositivo");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "No se pudieron activar las notificaciones (requiere HTTPS o localhost).",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      const endpoint = sub?.endpoint;
      if (sub) await sub.unsubscribe();
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      setSubscribed(false);
      toast.success("Notificaciones Push desactivadas en este dispositivo");
    } catch {
      toast.error("Error desactivando notificaciones");
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error enviando prueba");
      toast.success("Prueba enviada a la bandeja de notificaciones de tu dispositivo");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo enviar la prueba");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--accent-yellow)]/45 bg-[var(--surface-elevated)] p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-yellow)]/40 bg-[var(--accent-yellow)]/10 text-[var(--accent-yellow)]">
          {subscribed ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
        </div>
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-white">
            {subscribed
              ? "Notificaciones Push activas en este dispositivo"
              : "Recibe alertas en la bandeja de tu teléfono (tipo WhatsApp)"}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            {!supported
              ? "En iPhone/iPad: pulsa Compartir → Agregar a pantalla de inicio y abre la app desde allí. En Android/PC usa HTTPS (tu dominio en Vercel)."
              : permission === "denied"
                ? "Tienes los permisos bloqueados en el navegador. Actívalos en el candado de la barra de dirección."
                : subscribed
                  ? "Recibirás nuevos pedidos y actualizaciones directo en la barra de notificaciones incluso con la pestaña cerrada."
                  : "Actívalas para recibir un aviso instantáneo en tu celular cada vez que entre un pedido o cambie su estado."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {subscribed ? (
          <>
            <ActionButton
              variant="highlight"
              disabled={testing}
              onClick={handleTest}
              className="text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{testing ? "Enviando..." : "Enviar Prueba Push"}</span>
            </ActionButton>
            <ActionButton
              variant="hairline"
              disabled={busy}
              onClick={handleDisable}
              className="text-xs"
            >
              <BellOff className="h-3.5 w-3.5" />
              <span>Desactivar</span>
            </ActionButton>
          </>
        ) : (
          <ActionButton
            variant="tactile"
            disabled={busy || permission === "denied"}
            onClick={handleEnable}
            className="text-xs"
          >
            <BellRing className="h-3.5 w-3.5" />
            <span>{busy ? "Activando..." : "Activar en este Teléfono / PC"}</span>
          </ActionButton>
        )}
      </div>
    </div>
  );
}
