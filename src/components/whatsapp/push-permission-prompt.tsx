"use client";

import { useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/ui/action-button";

const DISMISS_KEY = "soul_push_prompt_dismissed_until";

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

export function PushPermissionPrompt({ isLoggedIn }: { isLoggedIn: boolean }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

  useEffect(() => {
    if (!isLoggedIn || !vapidPublicKey) return;
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      return;
    }

    if (Notification.permission === "denied") return;

    try {
      const dismissedUntil = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
      if (dismissedUntil > Date.now()) return;
    } catch {
      // ignore storage errors
    }

    // Si ya tiene permiso concedido, asegurar suscripción silenciosamente
    if (Notification.permission === "granted") {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then(async (reg) => {
          await navigator.serviceWorker.ready;
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
            });
          }
          await fetch("/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(sub.toJSON()),
          });
        })
        .catch(() => {});
      return;
    }

    // Permiso en "default": mostrar aviso limpio para pedir permiso con 1 toque
    const timer = setTimeout(() => setVisible(true), 1200);
    return () => clearTimeout(timer);
  }, [isLoggedIn, vapidPublicKey]);

  const handleDismiss = () => {
    setVisible(false);
    try {
      // No volver a preguntar por 24 horas
      window.localStorage.setItem(DISMISS_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
    } catch {
      // ignore
    }
  };

  const handleAllow = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        toast.info("No se activaron las notificaciones. Puedes activarlas luego en Alertas.");
        handleDismiss();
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
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "No se pudo guardar la suscripción");
      }

      setVisible(false);
      toast.success("¡Notificaciones activadas! Recibirás avisos directo en tu dispositivo.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "No se pudieron activar las notificaciones en este dispositivo.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Activar notificaciones"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl border border-[var(--accent-yellow)]/60 bg-[#121216]/95 p-4 shadow-[0_18px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:left-auto sm:right-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-yellow)]/45 bg-[var(--accent-yellow)]/15 text-[var(--accent-yellow)]">
          <BellRing className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-bold text-white">¿Recibir notificaciones de Soul Store?</p>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={handleDismiss}
              className="cursor-pointer rounded-lg p-0.5 text-[var(--ink-muted)] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs leading-snug text-[var(--ink-muted)]">
            Te avisaremos al instante en la bandeja de tu teléfono cuando llegue un pedido o se
            complete tu recarga.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <ActionButton
              variant="tactile"
              disabled={busy}
              onClick={handleAllow}
              className="px-3.5 py-1.5 text-xs"
            >
              <span>{busy ? "Activando..." : "Permitir notificaciones"}</span>
            </ActionButton>
            <ActionButton
              variant="hairline"
              disabled={busy}
              onClick={handleDismiss}
              className="px-3 py-1.5 text-xs"
            >
              <span>Ahora no</span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}
