import { cn } from "cn";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/labels";
import type { LeadStatus } from "@/lib/types";

export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <h1 className="max-w-[18ch] text-4xl leading-none font-medium tracking-[-0.045em] text-balance sm:text-5xl">
        {children}
      </h1>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-6 rounded-[2rem] bg-card p-8 sm:p-12">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-medium tracking-[-0.03em]">{title}</h2>
        <p className="max-w-[52ch] text-lg leading-relaxed text-muted-foreground">{text}</p>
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
  NEW: "bg-transparent text-foreground ring-1 ring-inset ring-input",
  DEMO_READY: "bg-[#f0dcd1] text-[#74300f]",
  PITCHED: "bg-secondary text-foreground",
  REPLIED: "bg-primary text-primary-foreground",
  CALL_BOOKED: "bg-foreground text-background",
  DEPOSIT_PAID: "bg-[#dbe6dc] text-[#23452f]",
  LIVE: "bg-[#2c5a3c] text-white",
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
