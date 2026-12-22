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
    <footer className="mt-auto border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-[var(--font-display)] text-lg font-bold text-[var(--ink-primary)]">
            {brandName}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            Checkout directo 1-a-1 · Entregas verificadas en tiempo real · Multidivisa P2P
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {socialLinks.length > 0 &&
            socialLinks.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-pink)] hover:text-[var(--accent-pink)]"
              >
                {link.name}
              </a>
            ))}
          <Link
            href="/soporte"
            className="rounded-[var(--radius-control)] border border-[var(--accent-yellow)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-yellow)] hover:bg-[var(--accent-yellow)] hover:text-[var(--accent-yellow-ink)]"
          >
            Soporte Directo
          </Link>
        </div>
      </div>
    </footer>
  );
}
