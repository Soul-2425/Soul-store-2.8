import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Dices, Layers, ShieldCheck, Zap } from "lucide-react";
import { getRootCatalogNodes, getStoreBootstrapData } from "@/lib/data/store-bootstrap";
import { ActionButton } from "@/components/ui/action-button";
import { PriceTag } from "@/components/catalog/price-tag";
import { SoulVortex } from "@/components/home/soul-vortex";
import { SoulMistOverlay } from "@/components/home/soul-mist-overlay";
import { CategoryIcon, CategoryWaveArt } from "@/components/home/category-wave-art";

function isNextImageOptimizable(src: string): boolean {
  return src.startsWith("/") || src.includes("kyannwxshqlrvuegkejr.supabase.co");
}

export default async function HomePage() {
  const [bootstrap, rootNodes] = await Promise.all([
    getStoreBootstrapData(),
    getRootCatalogNodes(),
  ]);

  const settings = bootstrap.settings;
  const activeCount = rootNodes.length;

  return (
    <main className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col gap-14 px-4 py-8 sm:px-6 sm:py-12">
      <SoulMistOverlay />
      {/* Sección Hero Energética (60% Izquierda / 40% Vórtice del Alma) */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.9fr]">
        <div className="space-y-6">
          <h1 className="font-[var(--font-display)] text-[clamp(2.4rem,5vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-[#FFF6E5] drop-shadow-[0_0_28px_rgba(255,183,43,0.18)]">
            {settings?.hero_title || "Recargas y Servicios Digitales al Instante"}
          </h1>

          <p className="max-w-xl text-[clamp(0.95rem,1.35vw,1.08rem)] leading-relaxed text-[#A0A5B5]">
            {settings?.hero_subtitle ||
              "Checkout directo 1-a-1, tasas P2P actualizadas y entregas verificadas en tiempo real."}
          </p>

          {/* Fila de Botones Cápsula */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a href={settings?.hero_button_link || "#catalogo"}>
              <ActionButton variant="tactile" className="px-6 py-3">
                <span>{settings?.hero_button_text || "Explorar Catálogo"}</span>
                <ArrowRight className="h-4 w-4" />
              </ActionButton>
            </a>
            <Link href="/comunidad">
              <ActionButton variant="highlight" className="py-3">
                Ver Entregas en Vivo
              </ActionButton>
            </Link>
            {bootstrap.casinoPublico && (
              <Link href="/casino">
                <ActionButton variant="urban" className="py-3">
                  <Dices className="h-4 w-4" />
                  <span>Casino Soul</span>
                </ActionButton>
              </Link>
            )}
            <Link href="/soporte">
              <ActionButton variant="hairline" className="py-3">
                Soporte Directo
              </ActionButton>
            </Link>
          </div>
        </div>

        {/* Columna Derecha: Vórtice del Alma + 4 Nodos Orbitando */}
        <SoulVortex />
      </section>

      {/* Sección Categorías y Servicios */}
      <section id="catalogo" className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-[var(--font-display)] text-[clamp(1.65rem,3vw,2.2rem)] font-bold text-white">
            Categorías y Servicios
          </h2>
          <span className="rounded-full border border-[#FFB72B]/40 bg-[rgba(255,183,43,0.08)] px-3.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#FFB72B]">
            {activeCount} {activeCount === 1 ? "categoría activa" : "categorías activas"}
          </span>
        </div>

        {rootNodes.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {rootNodes.map((node, index) => (
              <Link
                key={node.id}
                href={`/c/${node.slug}`}
                prefetch={true}
                className="soul-card group relative flex aspect-[16/10] min-h-[210px] flex-col justify-between overflow-hidden p-6 transition-transform duration-150 ease-[var(--ease-press)] hover:-translate-y-1 hover:shadow-[0_14px_45px_rgba(255,45,85,0.2)] active:scale-[0.98]"
              >
                {/* Imagen a pantalla completa dentro de la tarjeta (o arte de ondas si no tiene imagen) */}
                {node.image ? (
                  <>
                    <Image
                      src={node.image}
                      alt={node.name}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      unoptimized={!isNextImageOptimizable(node.image)}
                      className="pointer-events-none object-cover object-center transition-transform duration-300 ease-[var(--ease-press)] group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0a0c]/95 via-[#0a0a0c]/45 to-[#0a0a0c]/15"
                    />
                  </>
                ) : (
                  <CategoryWaveArt name={node.name} index={index} />
                )}

                <div className="relative z-10 flex items-start justify-between gap-2">
                  {!node.image ? <CategoryIcon name={node.name} index={index} /> : <span />}
                  {node.uses_stock_storage && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#FF2D55]/50 bg-[#0a0a0c]/75 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FFD24D] backdrop-blur-sm">
                      <Zap className="h-3 w-3" /> Stock Auto
                    </span>
                  )}
                </div>

                <div className="relative z-10 mt-auto space-y-1.5">
                  <h3 className="font-[var(--font-display)] text-2xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] group-hover:text-[#FFD24D]">
                    {node.name}
                  </h3>
                  <div className="flex items-center justify-between pt-0.5">
                    {typeof node.price === "number" ? (
                      <PriceTag
                        priceUsd={node.price}
                        className="text-sm text-[#FFD24D]"
                      />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E2E4E9] drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)] group-hover:text-white">
                        <span>Ver opciones</span>
                        <ArrowRight className="h-4 w-4 text-[#FFB72B] transition-transform duration-150 group-hover:translate-x-1" />
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="soul-card p-10 text-center">
            <Layers className="mx-auto mb-3 h-8 w-8 text-[#FFB72B]" />
            <p className="font-[var(--font-display)] text-lg font-bold text-white">
              Catálogo en preparación
            </p>
            <p className="mt-1 text-sm text-[#A0A5B5]">
              Pronto publicaremos nuestras categorías y servicios digitales disponibles.
            </p>
          </div>
        )}
      </section>

      {/* Beneficios Inferiores (Quick Badges redondeados 20px) */}
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Zap,
            title: "Despacho Atómico",
            desc: "Bodega digital cifrada con reserva concurrente y entrega inmediata al verificar pago.",
            iconColor: "text-[#FF2D55]",
            ring: "border-[#FF2D55]/35 bg-[#FF2D55]/10",
          },
          {
            icon: ShieldCheck,
            title: "Comprobante Obligatorio",
            desc: "Validación antifraude SHA-256 y verificación automática Binance Pay lista para producción.",
            iconColor: "text-[#FFD24D]",
            ring: "border-[#FFB72B]/35 bg-[#FFB72B]/10",
          },
          {
            icon: Layers,
            title: "Precios por Rango",
            desc: "Tarifas automáticas para Clientes y Revendedores según grado (GRADE_4 a SPECIAL).",
            iconColor: "text-[#FFA800]",
            ring: "border-[#FFA800]/35 bg-[#FFA800]/10",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="soul-panel flex items-start gap-4 p-5 hover:border-[#FFB72B]/35"
            >
              <span
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${item.ring}`}
              >
                <Icon className={`h-5 w-5 ${item.iconColor}`} />
              </span>
              <div>
                <h3 className="font-[var(--font-display)] text-lg font-bold text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#A0A5B5]">{item.desc}</p>
              </div>
            </div>
          );
        })}
      </section>
    </main>
  );
}
