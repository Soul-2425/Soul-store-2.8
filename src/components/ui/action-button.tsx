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
      "rounded-none border-b-2 border-[var(--ink-primary)] bg-transparent px-1 py-2 text-[var(--ink-primary)] hover:border-[var(--accent-yellow)] hover:text-[var(--accent-yellow)] active:translate-y-[1px]",
    tactile:
      "rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-primary)] px-4 py-2.5 text-[var(--ink-primary)] shadow-[3px_3px_0_var(--accent-yellow)] hover:bg-[var(--accent-primary-hover)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
    hairline:
      "rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5 text-[var(--ink-primary)] hover:border-[var(--ink-primary)] hover:bg-[var(--ink-primary)] hover:text-[var(--ink-inverse)] active:translate-y-[1px]",
    highlight:
      "rounded-[var(--radius-control)] border border-[var(--ink-inverse)] bg-[var(--accent-yellow)] px-4 py-2.5 text-[var(--accent-yellow-ink)] shadow-[3px_3px_0_var(--accent-primary)] hover:brightness-95 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
    urban:
      "rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--accent-pink)] px-4 py-2.5 text-[var(--ink-primary)] shadow-[3px_3px_0_var(--ink-inverse)] hover:brightness-95 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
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
