import Link from "next/link";
import type { OfficialLinkRow } from "@/lib/data/store-bootstrap";

export function StoreFooter({
  brandName,
  socialLinks,
}: {
  brandName: string;
  socialLinks: OfficialLinkRow[];
}) {
  return (
    <footer className="mt-16 px-4 pb-8 sm:px-6">
      <div className="soul-panel mx-auto flex max-w-7xl flex-col gap-5 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="font-[var(--font-display)] text-lg font-bold text-[#FFF6E5]">
            {brandName}
          </p>
          <p className="text-xs text-[#A0A5B5]">
            Checkout directo 1-a-1 · Entregas verificadas en tiempo real · Multidivisa P2P
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {socialLinks.length > 0 &&
            socialLinks.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-[#E2E4E9] hover:border-[#FFB72B]/60 hover:text-[#FFD24D]"
              >
                {link.name}
              </a>
            ))}
          <Link
            href="/soporte"
            className="rounded-full border border-[#FFB72B]/45 bg-[#FFB72B]/10 px-4 py-1.5 text-xs font-semibold text-[#FFD24D] hover:bg-[#FFB72B]/20"
          >
            Soporte Directo
          </Link>
        </div>
      </div>
    </footer>
  );
}
