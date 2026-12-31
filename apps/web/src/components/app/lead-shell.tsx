"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { EmptyState, LoadFailed } from "@/components/app/page-parts";
import { StatusSelect } from "@/components/app/status-select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { NICHE_LABELS } from "@/lib/labels";
import { useLead } from "@/lib/queries";

const STEPS = [
  { path: "", label: "Check" },
  { path: "/preview", label: "Preview" },
  { path: "/pitch", label: "Pitch" },
];

/** The heading and the three steps that every page of one lead shares. */
export function LeadShell({ leadId, children }: { leadId: string; children: ReactNode }) {
  const pathname = usePathname();
  const { data: lead, error, refetch } = useLead(leadId);
  const base = `/app/leads/${leadId}`;

  if (error instanceof ApiError && (error.status === 404 || error.status === 422)) {
    return (
      <EmptyState title="This lead is not here" text="It may have been deleted, or the link is wrong.">
        <Button asChild>
          <Link href="/app/leads">See all leads</Link>
        </Button>
      </EmptyState>
    );
  }
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <Link href="/app/leads" className="self-start py-1 text-muted-foreground hover:text-foreground">
          Back to leads
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          {lead ? (
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="text-4xl leading-none font-medium tracking-[-0.045em] text-balance break-words sm:text-5xl">
                {lead.business_name}
              </h1>
              <p className="text-lg text-muted-foreground">
                {NICHE_LABELS[lead.niche]} in {lead.area}
              </p>
            </div>
          ) : (
            <Skeleton className="h-20 w-80 max-w-full rounded-2xl" aria-label="Loading" />
          )}
          {lead && <StatusSelect lead={lead} />}
        </div>
        <nav aria-label="Steps for this lead" className="grid grid-cols-3 rounded-full bg-secondary p-1.5 sm:max-w-md">
          {STEPS.map(({ path, label }, index) => {
            const current = pathname === base + path;
            return (
              <Link
                key={label}
                href={base + path}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex h-11 items-center justify-center rounded-full transition-colors duration-300",
                  current ? "bg-card font-medium" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {index + 1}. {label}
              </Link>
            );
          })}
        </nav>
      </div>
      {lead && children}
    </div>
  );
}
