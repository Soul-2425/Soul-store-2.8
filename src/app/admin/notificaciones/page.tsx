"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { PushEnableBanner } from "@/components/whatsapp/push-enable-banner";
import type { Database } from "@/lib/types/database.types";

type TplRow = Database["public"]["Tables"]["notification_templates"]["Row"];

export default function AdminNotificacionesPage() {
  const [templates, setTemplates] = useState<TplRow[]>([]);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("notification_templates")
      .select("*")
      .order("event_key")
      .then(({ data }) => {
        if (data) setTemplates(data);
      });
  }, []);

  const handleSave = async (tpl: TplRow) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("notification_templates")
      .update({
        title: tpl.title,
        message_template: tpl.message_template,
        is_active: tpl.is_active,
      })
      .eq("id", tpl.id);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Plantilla ${tpl.event_key} guardada`);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <span className="font-mono text-xs text-[var(--accent-yellow)]">
          Variables: {"{juego} {cantidad} {precio} {pais} {orden} {cliente}"}
        </span>
        <h1 className="font-[var(--font-display)] text-3xl font-bold">
          Plantillas de Notificaciones
        </h1>
      </div>

      <PushEnableBanner />

      <div className="space-y-4">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="space-y-3 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[var(--accent-pink)]">
                {tpl.event_key}
              </span>
              <ActionButton
                variant="hairline"
                className="px-3 py-1 text-xs"
                onClick={() => handleSave(tpl)}
              >
                Guardar
              </ActionButton>
            </div>
            <input
              value={tpl.title}
              onChange={(e) =>
                setTemplates((prev) =>
                  prev.map((x) => (x.id === tpl.id ? { ...x, title: e.target.value } : x))
                )
              }
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={tpl.message_template}
              onChange={(e) =>
                setTemplates((prev) =>
                  prev.map((x) =>
                    x.id === tpl.id ? { ...x, message_template: e.target.value } : x
                  )
                )
              }
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-xs"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
