import Link from "next/link";
import { ArrowRight, Layers, ShieldCheck, Zap } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getStoreBootstrapData } from "@/lib/data/store-bootstrap";
import { ActionButton } from "@/components/ui/action-button";
import { PriceTag } from "@/components/catalog/price-tag";

export default async function HomePage() {
  const [bootstrap, supabase] = await Promise.all([
    getStoreBootstrapData(),
    createServerSupabaseClient(),
  ]);

  const { data: rootNodes } = await supabase
    .from("catalog_nodes")
    .select("*")
    .is("parent_id", null)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  const settings = bootstrap.settings;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6">
      {/* Hero Editorial — Paleta Negro Carbón + Rojo 70% + Amarillo 20% + Rosado Urbano */}
      <section className="relative overflow-hidden border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-2 w-full bg-[var(--accent-primary)]"
        />
        <div className="space-y-5">
          <h1 className="font-[var(--font-display)] text-[clamp(2.2rem,5vw,4rem)] font-bold leading-[1.03] tracking-tight text-[var(--ink-primary)]">
            {settings?.hero_title || "Recargas y Servicios Digitales al Instante"}
          </h1>

          <p className="max-w-2xl text-[clamp(1rem,1.4vw,1.15rem)] leading-relaxed text-[var(--ink-muted)]">
            {settings?.hero_subtitle ||
              "Compra directa con comprobante verificado, tasas P2P actualizadas, stock digital automático y soporte tipo WhatsApp."}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a href={settings?.hero_button_link || "#catalogo"}>
              <ActionButton variant="tactile">
                <span>{settings?.hero_button_text || "Explorar Catálogo"}</span>
                <ArrowRight className="h-4 w-4" />
              </ActionButton>
            </a>
            <Link href="/comunidad">
              <ActionButton variant="highlight">Ver Entregas en Vivo</ActionButton>
            </Link>
            <Link href="/soporte">
              <ActionButton variant="hairline">Soporte Directo</ActionButton>
            </Link>
          </div>
        </div>
      </section>

      {/* Catálogo Raíz */}
      <section id="catalogo" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
          <h2 className="font-[var(--font-display)] text-[clamp(1.6rem,3vw,2.4rem)] font-bold text-[var(--ink-primary)]">
            Categorías y Servicios
          </h2>
          <span className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
            {(rootNodes ?? []).length} categorías activas
          </span>
        </div>

        {rootNodes && rootNodes.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rootNodes.map((node) => (
              <Link
                key={node.id}
                href={`/c/${node.slug}`}
                className="group flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 hover:border-[var(--accent-primary)]"
              >
                <div className="space-y-3">
                  {node.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={node.image}
                      alt={node.name}
                      className="h-40 w-full border border-[var(--border-hairline)] object-cover"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-yellow)]">
                      {node.is_direct_to_info ? "COMPRA DIRECTA" : node.level_type}
                    </span>
                    {node.uses_stock_storage && (
                      <span className="inline-flex items-center gap-1 bg-[var(--accent-pink)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--ink-primary)]">
                        <Zap className="h-3 w-3" /> Stock Auto
                      </span>
                    )}
                  </div>
                  <h3 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-yellow)]">
                    {node.name}
                  </h3>
                  {node.seo_description && (
                    <p className="line-clamp-2 text-sm text-[var(--ink-muted)]">
                      {node.seo_description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                  {typeof node.price === "number" ? (
                    <PriceTag
                      priceUsd={node.price}
                      className="text-base text-[var(--accent-yellow)]"
                    />
                  ) : (
                    <span className="font-mono text-xs text-[var(--ink-muted)]">
                      Ver opciones
                    </span>
                  )}
                  <ArrowRight className="h-4 w-4 text-[var(--accent-primary)] transition-transform duration-150 group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-10 text-center">
            <Layers className="mx-auto mb-3 h-8 w-8 text-[var(--accent-yellow)]" />
            <p className="font-[var(--font-display)] text-lg font-bold text-[var(--ink-primary)]">
              Catálogo en preparación
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Pronto publicaremos nuestras categorías y servicios digitales disponibles.
            </p>
          </div>
        )}
      </section>

      {/* Pilares de Confianza */}
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Zap,
            title: "Despacho Atómico",
            desc: "Bodega digital cifrada con reserva concurrente y entrega inmediata al verificar pago.",
          },
          {
            icon: ShieldCheck,
            title: "Comprobante Obligatorio",
            desc: "Validación antifraude SHA-256 y verificación automática Binance Pay (lista para Fase Final).",
          },
          {
            icon: Layers,
            title: "Precios por Rango",
            desc: "Tarifas automáticas para Clientes y Revendedores según grado (GRADE_4 a SPECIAL).",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
            >
              <Icon className="mb-3 h-5 w-5 text-[var(--accent-primary)]" />
              <h3 className="font-[var(--font-display)] text-lg font-bold text-[var(--ink-primary)]">
                {item.title}
              </h3>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">{item.desc}</p>
            </div>
          );
        })}
      </section>
    </main>
  );
}
