"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { EmptyState, LoadFailed, PageTitle } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { daysAgo, formatCall, isPast, NICHE_LABELS, STATUS_LABELS } from "@/lib/labels";
import { useDashboard } from "@/lib/queries";
import { LEAD_STATUSES, type Dashboard, type Lead } from "@/lib/types";

function headline({ status_counts: counts, calls }: Dashboard): string {
  if (counts.REPLIED) return counts.REPLIED === 1 ? "One business replied" : `${counts.REPLIED} businesses replied`;
  if (counts.DEMO_READY)
    return counts.DEMO_READY === 1
      ? "One preview is ready to pitch"
      : `${counts.DEMO_READY} previews are ready to pitch`;
  if (calls.length) return "Get ready for your next call";
  return counts.NEW ? "Check your next lead" : "You are up to date";
}

function LeadList({
  title,
  leads,
  note,
  action,
}: {
  title: string;
  leads: Lead[];
  note: (lead: Lead) => string;
  action: (lead: Lead) => ReactNode;
}) {
  if (leads.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-medium tracking-[-0.02em]">{title}</h2>
      <ul>
        {leads.map((lead) => (
          <li key={lead.id} className="flex items-center justify-between gap-4 border-b py-4 last:border-0">
            <Link href={`/app/leads/${lead.id}`} className="min-w-0 flex-1">
              <span className="block truncate text-lg font-medium">{lead.business_name}</span>
              <span className="text-muted-foreground">{note(lead)}</span>
            </Link>
            {action(lead)}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function HomePage() {
  const { data, error, refetch } = useDashboard();
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!data) {
    return (
      <div className="flex flex-col gap-8" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-12 w-96 max-w-full rounded-2xl" />
        <Skeleton className="h-28 rounded-[2rem]" />
        <Skeleton className="h-64 rounded-[2rem]" />
      </div>
    );
  }

  const addActions = (
    <>
      <Button asChild variant="outline">
        <Link href="/app/leads/import">Import a CSV</Link>
      </Button>
      <Button asChild>
        <Link href="/app/leads?add=1">Add a lead</Link>
      </Button>
    </>
  );
  if (LEAD_STATUSES.every((status) => data.status_counts[status] === 0)) {
    return (
      <div className="flex flex-col gap-10">
        <PageTitle>Start with one business</PageTitle>
        <EmptyState
          title="Who near you has no website?"
          text="Add their name, area and phone number. You will check a few facts, make a preview, then send it on WhatsApp."
        >
          {addActions}
        </EmptyState>
      </div>
    );
  }

  const [call] = data.calls;
  const pitchButton = (lead: Lead, label: string, main: boolean) => (
    <Button asChild variant={main ? "default" : "outline"}>
      <Link href={`/app/leads/${lead.id}/pitch${main ? "" : "?kind=follow_up"}`}>{label}</Link>
    </Button>
  );
  const openButton = (lead: Lead) => (
    <Button asChild variant="outline">
      <Link href={`/app/leads/${lead.id}`}>Open</Link>
    </Button>
  );

  return (
    <div className="flex flex-col gap-12">
      <PageTitle actions={addActions}>{headline(data)}</PageTitle>
      <nav aria-label="Leads by status" className="-mx-5 [scrollbar-width:none] overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-1 rounded-[1.75rem] bg-card p-2">
          {LEAD_STATUSES.filter((status) => status !== "ARCHIVED").map((status) => (
            <li key={status} className="flex-1">
              <Link
                href={`/app/leads?status=${status}`}
                className="flex min-w-28 flex-col gap-1 rounded-[1.4rem] p-4 transition-colors duration-300 hover:bg-muted"
              >
                <span className="text-3xl leading-none font-medium tracking-[-0.04em] tabular-nums">
                  {data.status_counts[status]}
                </span>
                <span className="whitespace-nowrap text-muted-foreground">{STATUS_LABELS[status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid items-start gap-12 xl:grid-cols-[1.7fr_1fr] xl:gap-16">
        <div className="flex flex-col gap-12">
          <LeadList
            title="They replied"
            leads={data.replies}
            note={(lead) => (lead.last_pitched_at ? `Pitched ${daysAgo(lead.last_pitched_at)}` : lead.area)}
            action={openButton}
          />
          <LeadList
            title="Ready to pitch"
            leads={data.ready}
            note={(lead) => `${NICHE_LABELS[lead.niche]} in ${lead.area}`}
            action={(lead) => pitchButton(lead, "Pitch", true)}
          />
          <LeadList
            title="No reply for three days or more"
            leads={data.follow_ups}
            note={(lead) => (lead.last_pitched_at ? `Pitched ${daysAgo(lead.last_pitched_at)}` : lead.area)}
            action={(lead) => pitchButton(lead, "Follow up", false)}
          />
          {data.status_counts.NEW > 0 && (
            <section className="flex flex-col items-start gap-4">
              <div>
                <h2 className="text-xl font-medium tracking-[-0.02em]">
                  {data.status_counts.NEW === 1
                    ? "One lead needs checking"
                    : `${data.status_counts.NEW} leads need checking`}
                </h2>
                <p className="text-lg text-muted-foreground">
                  Confirm they have no website and that the phone is on WhatsApp.
                </p>
              </div>
              <Button asChild variant="outline">
                <Link href="/app/leads?status=NEW">See new leads</Link>
              </Button>
            </section>
          )}
        </div>
        {call && (
          <section className="flex flex-col gap-6 rounded-[2rem] bg-foreground p-8 text-background">
            <h2 className="text-background/70">
              {call.call_at && isPast(call.call_at) ? "This call time has passed" : "Next call"}
            </h2>
            <div>
              <p className="text-3xl leading-tight font-medium tracking-[-0.035em]">
                {call.call_at ? formatCall(call.call_at) : "No time set"}
              </p>
              <p className="mt-2 text-lg text-background/70">{call.business_name}</p>
            </div>
            <Button asChild variant="secondary" className="self-start">
              <Link href={`/app/leads/${call.id}`}>Open the notes</Link>
            </Button>
          </section>
        )}
      </div>
    </div>
  );
}
