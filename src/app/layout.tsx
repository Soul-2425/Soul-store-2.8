import type { Metadata } from "next";
import { JetBrains_Mono, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { getStoreBootstrapData } from "@/lib/data/store-bootstrap";
import { CurrencyProvider } from "@/lib/context/currency-context";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import { PushPermissionPrompt } from "@/components/whatsapp/push-permission-prompt";
import "./globals.css";

export const dynamic = "force-dynamic";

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
  const { settings } = await getStoreBootstrapData();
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

  return (
    <html
      lang="es"
      className={`${playfairDisplay.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col overflow-x-hidden bg-[var(--surface-base)] text-[var(--ink-primary)]">
        {/* Ambient Glows etéreos (Rojo Soul + Ámbar Oro) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -left-32 -top-24 -z-10 h-[460px] w-[460px] rounded-full bg-[#FF2A4B] opacity-[0.14] blur-[140px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -right-24 top-16 -z-10 h-[500px] w-[500px] rounded-full bg-[#FFB72B] opacity-[0.13] blur-[150px]"
        />

        <CurrencyProvider currencies={bootstrap.currencies} p2p={bootstrap.p2p}>
          <StoreHeader
            brandName={brandName}
            user={bootstrap.user}
            casinoPublico={bootstrap.casinoPublico}
          />
          <div className="flex-1 flex flex-col">{children}</div>
          <StoreFooter brandName={brandName} socialLinks={bootstrap.socialLinks} />
          <PushPermissionPrompt isLoggedIn={Boolean(bootstrap.user)} />
          <Toaster theme="dark" position="bottom-right" richColors />
        </CurrencyProvider>
      </body>
    </html>
  );
}
