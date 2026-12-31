import { cn } from "cn";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/labels";
import type { LeadStatus } from "@/lib/types";

export function PageTitle({ children, text, actions }: { children: ReactNode; text?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-medium tracking-[-0.04em] text-balance sm:text-[2.1rem]">
          {children}
        </h1>
        {text && <p className="max-w-[62ch] text-muted-foreground">{text}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** A quiet panel. Use it to group things that belong together, not around every item. */
export function Panel({
  title,
  action,
  className,
  children,
}: {
  title?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex flex-col gap-4 rounded-3xl bg-card p-5 sm:p-6", className)}>
      {(title || action) && (
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium tracking-[-0.02em]">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-5 rounded-3xl bg-card p-7 sm:p-10">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-xl font-medium tracking-[-0.03em]">{title}</h2>
        <p className="max-w-[56ch] text-pretty text-muted-foreground">{text}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function LoadFailed({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <EmptyState title="This did not load" text={errorMessage(error)}>
      <Button onClick={retry}>Try again</Button>
    </EmptyState>
  );
}

export const STATUS_STYLES: Record<LeadStatus, string> = {
  FOUND: "bg-transparent text-foreground ring-1 ring-inset ring-input",
  PREVIEW_READY: "bg-[#f3e1d7] text-[#74300f]",
  CONTACTED: "bg-secondary text-foreground",
  PREVIEW_VIEWED: "bg-[#ecc4ad] text-[#5c240a]",
  REPLIED: "bg-primary text-primary-foreground",
  CALL_BOOKED: "bg-foreground text-background",
  PROPOSAL_SENT: "bg-[#5a5048] text-white",
  DEPOSIT_PAID: "bg-[#dbe6dc] text-[#23452f]",
  COMPLETED: "bg-[#2c5a3c] text-white",
  ARCHIVED: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap",
        STATUS_STYLES[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
