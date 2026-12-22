import type { Metadata } from "next";
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { getStoreBootstrapData } from "@/lib/data/store-bootstrap";
import { CurrencyProvider } from "@/lib/context/currency-context";
import { StoreHeader } from "@/components/layout/store-header";
import { StoreFooter } from "@/components/layout/store-footer";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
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
  const brand = settings?.brand_name || "Soul store v2.8";
  return {
    title: {
      default: brand,
      template: `%s | ${brand}`,
    },
    description:
      settings?.hero_subtitle ||
      "E-Commerce de servicios digitales, checkout directo, comunidad social, multidivisa P2P y soporte en tiempo real.",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const bootstrap = await getStoreBootstrapData();
  const brandName = bootstrap.settings?.brand_name || "Soul store v2.8";

  const dynamicStyle: Record<string, string> = {};
  if (bootstrap.settings?.primary_button_bg) {
    dynamicStyle["--primary"] = bootstrap.settings.primary_button_bg;
  }
  if (bootstrap.settings?.primary_button_text) {
    dynamicStyle["--primary-foreground"] = bootstrap.settings.primary_button_text;
  }

  return (
    <html
      lang="es"
      style={dynamicStyle as React.CSSProperties}
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--surface-base)] text-[var(--ink-primary)]">
        <CurrencyProvider currencies={bootstrap.currencies} p2p={bootstrap.p2p}>
          <StoreHeader brandName={brandName} user={bootstrap.user} />
          <div className="flex-1 flex flex-col">{children}</div>
          <StoreFooter brandName={brandName} socialLinks={bootstrap.socialLinks} />
          <Toaster theme="dark" position="bottom-right" richColors />
        </CurrencyProvider>
      </body>
    </html>
  );
}
