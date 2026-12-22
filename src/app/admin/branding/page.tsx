"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";

export default function AdminBrandingPage() {
  const [id, setId] = useState<string | null>(null);
  const [brandName, setBrandName] = useState("Soul store v2.8");
  const [heroTitle, setHeroTitle] = useState("");
  const [heroSubtitle, setHeroSubtitle] = useState("");
  const [heroButtonText, setHeroButtonText] = useState("Explorar Catálogo");
  const [primaryBg, setPrimaryBg] = useState("#e11d2e");
  const [pageBgColor, setPageBgColor] = useState("#0f0f12");

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("site_settings")
      .select("*")
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setId(data.id);
        setBrandName(data.brand_name);
        setHeroTitle(data.hero_title ?? "");
        setHeroSubtitle(data.hero_subtitle ?? "");
        setHeroButtonText(data.hero_button_text ?? "Explorar Catálogo");
        setPrimaryBg(data.primary_button_bg ?? "#e11d2e");
        setPageBgColor(data.page_background_color ?? "#0f0f12");
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("site_settings")
      .update({
        brand_name: brandName,
        hero_title: heroTitle,
        hero_subtitle: heroSubtitle,
        hero_button_text: heroButtonText,
        primary_button_bg: primaryBg,
        page_background_color: pageBgColor,
      })
      .eq("id", id);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Branding actualizado");
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <h1 className="font-[var(--font-display)] text-3xl font-bold">
          Branding y Personalización Visual Global
        </h1>
      </div>

      <form
        onSubmit={handleSave}
        className="grid max-w-2xl gap-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6"
      >
        <input
          value={brandName}
          onChange={(e) => setBrandName(e.target.value)}
          placeholder="Nombre de marca"
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        />
        <input
          value={heroTitle}
          onChange={(e) => setHeroTitle(e.target.value)}
          placeholder="Título del Hero"
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        />
        <textarea
          rows={3}
          value={heroSubtitle}
          onChange={(e) => setHeroSubtitle(e.target.value)}
          placeholder="Subtítulo del Hero"
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        />
        <input
          value={heroButtonText}
          onChange={(e) => setHeroButtonText(e.target.value)}
          placeholder="Texto botón Hero"
          className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm"
        />
        <div className="grid grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-mono">
            <span>Color Principal</span>
            <input
              type="color"
              value={primaryBg}
              onChange={(e) => setPrimaryBg(e.target.value)}
              className="h-10 w-full cursor-pointer border border-[var(--border-hairline)] bg-transparent"
            />
          </label>
          <label className="space-y-1 text-xs font-mono">
            <span>Fondo Global</span>
            <input
              type="color"
              value={pageBgColor}
              onChange={(e) => setPageBgColor(e.target.value)}
              className="h-10 w-full cursor-pointer border border-[var(--border-hairline)] bg-transparent"
            />
          </label>
        </div>
        <ActionButton type="submit" variant="tactile">
          Guardar Branding
        </ActionButton>
      </form>
    </div>
  );
}
