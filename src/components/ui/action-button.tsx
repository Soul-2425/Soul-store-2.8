import type { ButtonHTMLAttributes } from "react";

export type ActionButtonVariant = "editorial" | "tactile" | "hairline" | "highlight" | "urban";

export interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ActionButtonVariant;
}

export function ActionButton({
  variant = "tactile",
  className = "",
  type = "button",
  disabled,
  ...props
}: ActionButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-[var(--font-sans)] text-sm font-semibold tracking-tight transition-transform duration-150 ease-[var(--ease-press)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-yellow)] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer";

  const variants: Record<ActionButtonVariant, string> = {
    editorial:
      "rounded-none border-b-2 border-[var(--accent-yellow)]/70 bg-transparent px-1 py-2 text-[var(--ink-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-gold-light)] active:translate-y-[1px]",
    tactile:
      "rounded-full border border-white/15 bg-[linear-gradient(90deg,#FF2D55_0%,#FFA800_100%)] px-6 py-2.5 text-white shadow-[0_4px_22px_rgba(255,45,85,0.38)] hover:brightness-110 active:translate-y-[1px] active:scale-[0.98]",
    highlight:
      "rounded-full border border-[rgba(255,183,43,0.45)] bg-[rgba(22,20,18,0.72)] backdrop-blur-md px-5 py-2.5 text-[var(--accent-gold-light)] shadow-[0_0_20px_rgba(255,183,43,0.12)] hover:border-[var(--accent-gold-light)] hover:bg-[rgba(255,183,43,0.12)] active:translate-y-[1px]",
    urban:
      "rounded-full border border-[rgba(255,45,85,0.45)] bg-[rgba(220,38,38,0.22)] backdrop-blur-md px-5 py-2.5 text-[#ffd5dc] shadow-[0_0_20px_rgba(255,45,85,0.18)] hover:border-[var(--accent-primary)] hover:bg-[rgba(255,45,85,0.32)] active:translate-y-[1px]",
    hairline:
      "rounded-full border border-white/15 bg-[rgba(20,20,26,0.68)] backdrop-blur-md px-5 py-2.5 text-[var(--ink-bone)] hover:border-white/35 hover:bg-[rgba(34,34,44,0.82)] hover:text-white active:translate-y-[1px]",
  };

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
