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
import { NICHE_LABELS, OPPORTUNITY_LABELS } from "@/lib/labels";
import { useLead } from "@/lib/queries";

const STEPS = [
  { path: "", label: "Check" },
  { path: "/preview", label: "Preview" },
  { path: "/call", label: "Call" },
  { path: "/message", label: "Message" },
  { path: "/deal", label: "Deal" },
];

/** The heading and the five steps that every page of one lead shares. */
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
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          {lead ? (
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-3xl leading-tight font-medium tracking-[-0.04em] text-balance break-words sm:text-[2.1rem]">
                {lead.business_name}
              </h1>
              <p className="text-muted-foreground">
                {OPPORTUNITY_LABELS[lead.opportunity]}. {NICHE_LABELS[lead.niche]} in {lead.area}
              </p>
            </div>
          ) : (
            <Skeleton className="h-20 w-80 max-w-full rounded-2xl" aria-label="Loading" />
          )}
          {lead && <StatusSelect lead={lead} />}
        </div>
        <nav aria-label="Steps for this lead" className="grid grid-cols-5 rounded-full bg-card p-1.5 sm:max-w-2xl">
          {STEPS.map(({ path, label }, index) => {
            const current = pathname === base + path;
            return (
              <Link
                key={label}
                href={base + path}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex h-11 items-center justify-center rounded-full text-[15px] transition-colors duration-300 sm:text-base",
                  current ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="hidden sm:inline">{index + 1}.&nbsp;</span>
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
      {lead && children}
    </div>
  );
}
