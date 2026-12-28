import type { Metadata } from "next";
import { JetBrains_Mono, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { getPublicStoreBootstrap, getStoreBootstrapData } from "@/lib/data/store-bootstrap";
import { CurrencyProvider } from "@/lib/context/currency-context";
import { AdminPricePreviewProvider } from "@/lib/context/admin-price-preview-context";
import type { PricingGrade, PricingRole } from "@/lib/pricing/engine";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { PushPermissionPrompt } from "@/components/whatsapp/push-permission-prompt";
import "./globals.css";

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-playfair",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getPublicStoreBootstrap();
  const brand = settings?.brand_name || "Soul Store v2.8";
  return {
    title: {
      default: brand,
      template: `%s | ${brand}`,
    },
    description:
      settings?.hero_subtitle ||
      "Checkout directo 1-a-1, tasas P2P actualizadas y entregas verificadas en tiempo real.",
    manifest: "/manifest.json",
    ...(settings?.favicon_key
      ? {
          icons: {
            icon: settings.favicon_key,
            shortcut: settings.favicon_key,
            apple: settings.favicon_key,
          },
        }
      : {}),
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: brand,
    },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const bootstrap = await getStoreBootstrapData();
  const brandName = bootstrap.settings?.brand_name || "Soul Store v2.8";
  const isStaff = Boolean(
    bootstrap.user && ["SUPER_ADMIN", "MODERATOR"].includes(bootstrap.user.baseRole)
  );
  const initialRole: PricingRole =
    bootstrap.user?.baseRole === "RESELLER" ? "RESELLER" : "CUSTOMER";
  const initialGrade: PricingGrade =
    (bootstrap.user?.tierGrade as PricingGrade) ?? "GRADE_4";

  return (
    <html
      lang="es"
      className={`${playfairDisplay.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col overflow-x-hidden bg-[var(--surface-base)] text-[var(--ink-primary)]">
        {/* Ambient Glows pre-difuminados sin filter:blur(150px) (costo GPU casi nulo) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              "radial-gradient(520px circle at 8% 4%, rgba(255, 42, 75, 0.13) 0%, transparent 72%), radial-gradient(560px circle at 92% 14%, rgba(255, 183, 43, 0.12) 0%, transparent 72%)",
          }}
        />

        <CurrencyProvider currencies={bootstrap.currencies} p2p={bootstrap.p2p}>
          <AdminPricePreviewProvider
            isStaff={isStaff}
            initialRole={initialRole}
            initialGrade={initialGrade}
          >
            <StoreHeader
              brandName={brandName}
              logoUrl={bootstrap.settings?.logo_key ?? null}
              user={bootstrap.user}
              casinoPublico={bootstrap.casinoPublico}
            />
            <div className="flex-1 flex flex-col">{children}</div>
            <StoreFooter brandName={brandName} socialLinks={bootstrap.socialLinks} />
            <PushPermissionPrompt isLoggedIn={Boolean(bootstrap.user)} />
            <Toaster theme="dark" position="bottom-right" richColors />
          </AdminPricePreviewProvider>
        </CurrencyProvider>
      </body>
    </html>
  );
}
