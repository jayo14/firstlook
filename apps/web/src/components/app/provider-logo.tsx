import { cn } from "cn";

// Serper has no vector logo.
const PNG = new Set(["serper"]);

/** The logos are files of ours, so no other site learns that this page was opened. */
export function ProviderLogo({ id, className }: { id: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white ring-1 ring-border ring-inset",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG has nothing to optimise */}
      <img src={`/providers/${id}.${PNG.has(id) ? "png" : "svg"}`} alt="" className="size-1/2" />
    </span>
  );
}
