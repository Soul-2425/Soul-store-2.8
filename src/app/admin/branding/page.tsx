"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";

export default function AdminBrandingPage() {
  const router = useRouter();
  const [id, setId] = useState<string | null>(null);
  const [brandName, setBrandName] = useState("Soul store v2.8");
  const [heroTitle, setHeroTitle] = useState("");
  const [heroSubtitle, setHeroSubtitle] = useState("");
  const [heroButtonText, setHeroButtonText] = useState("Explorar Catálogo");
  const [primaryBg, setPrimaryBg] = useState("#e11d2e");
  const [pageBgColor, setPageBgColor] = useState("#0f0f12");

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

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
        setLogoUrl(data.logo_key ?? null);
        setLogoPreview(data.logo_key ?? null);
        setFaviconUrl(data.favicon_key ?? null);
        setFaviconPreview(data.favicon_key ?? null);
      });
  }, []);

  const uploadBrandingAsset = async (file: File, prefix: "logo" | "favicon"): Promise<string> => {
    const supabase = createClient();
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const filePath = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await supabase.storage
      .from("branding")
      .upload(filePath, file, { upsert: true });
    if (error) throw new Error(`Error subiendo ${prefix}: ${error.message}`);
    const { data } = supabase.storage.from("branding").getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    try {
      const supabase = createClient();

      let nextLogo = logoUrl;
      if (logoFile) {
        nextLogo = await uploadBrandingAsset(logoFile, "logo");
      }

      let nextFavicon = faviconUrl;
      if (faviconFile) {
        nextFavicon = await uploadBrandingAsset(faviconFile, "favicon");
      }

      const { error } = await supabase
        .from("site_settings")
        .update({
          brand_name: brandName.trim() || "Soul Store",
          logo_key: nextLogo,
          favicon_key: nextFavicon,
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

      setLogoUrl(nextLogo);
      setLogoPreview(nextLogo);
      setLogoFile(null);
      setFaviconUrl(nextFavicon);
      setFaviconPreview(nextFavicon);
      setFaviconFile(null);

      await fetch("/api/admin/cache/revalidate", { method: "POST" }).catch(() => {});
      router.refresh();
      toast.success("Branding, logo y favicon actualizados");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error guardando branding");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
          Branding y Personalización Visual Global
        </h1>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Configura el logo de la cabecera, el favicon de la pestaña, textos del hero y colores de
          marca.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="grid max-w-2xl gap-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6"
      >
        {/* Logo y Favicon */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Logo de la página */}
          <div className="space-y-2 rounded-xl border border-white/10 bg-[var(--surface-base)] p-4">
            <span className="block font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
              Logo de la Página
            </span>
            <div className="flex items-center gap-3">
              {logoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoPreview}
                  alt="Vista previa del logo"
                  className="h-14 w-14 rounded-xl border border-[var(--accent-yellow)]/40 bg-black/40 object-contain p-1"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-white/20 bg-black/30 font-mono text-[10px] text-[var(--ink-muted)]">
                  Sin logo
                </div>
              )}
              <div className="flex flex-1 flex-col gap-1.5">
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{logoPreview ? "Cambiar logo" : "Subir logo"}</span>
                  <input
                    type="file"
                    accept="image/png,image/svg+xml,image/webp,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      if (!f) return;
                      setLogoFile(f);
                      setLogoPreview(URL.createObjectURL(f));
                    }}
                  />
                </label>
                {logoPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoFile(null);
                      setLogoUrl(null);
                      setLogoPreview(null);
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 font-mono text-[11px] text-[var(--ink-muted)] hover:text-[#FF2D55]"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Quitar logo</span>
                  </button>
                )}
              </div>
            </div>
            <p className="font-mono text-[10px] text-[var(--ink-muted)]">
              PNG o SVG transparente recomendado.
            </p>
          </div>

          {/* Favicon */}
          <div className="space-y-2 rounded-xl border border-white/10 bg-[var(--surface-base)] p-4">
            <span className="block font-mono text-xs font-bold uppercase text-[var(--accent-yellow)]">
              Favicon (Icono de pestaña)
            </span>
            <div className="flex items-center gap-3">
              {faviconPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={faviconPreview}
                  alt="Vista previa del favicon"
                  className="h-14 w-14 rounded-xl border border-[var(--accent-yellow)]/40 bg-black/40 object-contain p-2"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-white/20 bg-black/30 font-mono text-[10px] text-[var(--ink-muted)]">
                  Favicon
                </div>
              )}
              <div className="flex flex-1 flex-col gap-1.5">
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{faviconPreview ? "Cambiar favicon" : "Subir favicon"}</span>
                  <input
                    type="file"
                    accept="image/x-icon,image/png,image/svg+xml,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      if (!f) return;
                      setFaviconFile(f);
                      setFaviconPreview(URL.createObjectURL(f));
                    }}
                  />
                </label>
                {faviconPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setFaviconFile(null);
                      setFaviconUrl(null);
                      setFaviconPreview(null);
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 font-mono text-[11px] text-[var(--ink-muted)] hover:text-[#FF2D55]"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Quitar favicon</span>
                  </button>
                )}
              </div>
            </div>
            <p className="font-mono text-[10px] text-[var(--ink-muted)]">
              Cuadrado 64×64 o 192×192 (PNG, ICO o SVG).
            </p>
          </div>
        </div>

        <label className="space-y-1.5">
          <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
            Nombre de marca
          </span>
          <input
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Nombre de marca"
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
          />
        </label>

        <label className="space-y-1.5">
          <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
            Título del Hero
          </span>
          <input
            value={heroTitle}
            onChange={(e) => setHeroTitle(e.target.value)}
            placeholder="Título del Hero"
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
          />
        </label>

        <label className="space-y-1.5">
          <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
            Subtítulo del Hero
          </span>
          <textarea
            rows={3}
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
            placeholder="Subtítulo del Hero"
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
          />
        </label>

        <label className="space-y-1.5">
          <span className="block font-mono text-xs uppercase text-[var(--ink-muted)]">
            Texto botón Hero
          </span>
          <input
            value={heroButtonText}
            onChange={(e) => setHeroButtonText(e.target.value)}
            placeholder="Texto botón Hero"
            className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-mono">
            <span>Color Principal</span>
            <input
              type="color"
              value={primaryBg}
              onChange={(e) => setPrimaryBg(e.target.value)}
              className="h-10 w-full cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-transparent"
            />
          </label>
          <label className="space-y-1 text-xs font-mono">
            <span>Fondo Global</span>
            <input
              type="color"
              value={pageBgColor}
              onChange={(e) => setPageBgColor(e.target.value)}
              className="h-10 w-full cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-transparent"
            />
          </label>
        </div>

        <ActionButton type="submit" variant="tactile" disabled={saving}>
          {saving ? "Guardando..." : "Guardar Branding"}
        </ActionButton>
      </form>
    </div>
  );
}
