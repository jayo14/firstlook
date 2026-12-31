import { cn } from "cn";

/** The mark on its own. Keep it the same as src/app/icon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={cn("size-7 shrink-0", className)} aria-hidden="true">
      <rect width="28" height="28" rx="8.5" fill="#97401f" />
      <path d="M6 18.5a8 8 0 0 1 16 0z" fill="#fffaf6" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-lg font-semibold tracking-[-0.03em]", className)}>
      <LogoMark />
      FirstLook
    </span>
  );
}
