import { cn } from "cn";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-lg font-semibold tracking-[-0.03em]", className)}>
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden="true">
        <rect width="28" height="28" rx="8.5" className="fill-primary" />
        <path d="M6 18.5a8 8 0 0 1 16 0z" className="fill-primary-foreground" />
      </svg>
      FirstLook
    </span>
  );
}
