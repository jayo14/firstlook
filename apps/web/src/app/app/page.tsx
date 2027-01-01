"use client";

import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { EmptyState, LoadFailed, PageTitle, Panel } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  describeEvent,
  formatCall,
  formatMoney,
  isPast,
  NICHE_LABELS,
  OPPORTUNITY_LABELS,
  STATUS_LABELS,
  timeAgo,
} from "@/lib/labels";
import { useDashboard } from "@/lib/queries";
import { LEAD_STATUSES, type Dashboard, type Lead } from "@/lib/types";

const count = (total: number, one: string, many: string) => (total === 1 ? one : `${total} ${many}`);

function headline({ status_counts: counts, follow_ups_due, calls, to_call }: Dashboard): string {
  if (counts.REPLIED) return count(counts.REPLIED, "One business replied", "businesses replied");
  if (follow_ups_due) return count(follow_ups_due, "One follow-up is due", "follow-ups are due");
  if (to_call.length) return count(to_call.length, "One business to call today", "businesses to call today");
  if (counts.PREVIEW_READY)
    return count(counts.PREVIEW_READY, "One preview is ready to send", "previews are ready to send");
  if (calls.length) return "Get ready for your next call";
  return counts.FOUND ? "Make your next preview" : "You are up to date";
}

export default function HomePage() {
  const { data, error, refetch } = useDashboard();
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!data) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-10 w-80 max-w-full rounded-2xl" />
        <Skeleton className="h-32 rounded-3xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    );
  }
  if (LEAD_STATUSES.every((status) => data.status_counts[status] === 0)) {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle>Find your first business</PageTitle>
        <EmptyState
          title="Who near you has no website?"
          text="Pick a kind of business and an area. FirstLook lists the ones without a website, with a way to reach them."
        >
          <Button asChild>
            <Link href="/app/find">Find leads</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/app/leads?add=1">Add one yourself</Link>
          </Button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle>{headline(data)}</PageTitle>
      <ToCall leads={data.to_call} />
      <MoneyCards data={data} />
      <Pipeline data={data} />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1.7fr_1fr]">
        <NextUp data={data} />
        <div className="flex flex-col gap-6">
          <NextCall lead={data.calls[0]} />
          <Recent data={data} />
        </div>
      </div>
    </div>
  );
}

/** The day's work: who to ring next, each with its script ready. */
function ToCall({ leads }: { leads: Lead[] }) {
  if (leads.length === 0) return null;
  return (
    <Panel title="Your calls" className="gap-2">
      <p className="text-muted-foreground">The script is ready for each one. Most will not say yes, so keep going.</p>
      <ul>
        {leads.map((lead) => (
          <Row
            key={lead.id}
            lead={lead}
            note={`${OPPORTUNITY_LABELS[lead.opportunity]}. ${NICHE_LABELS[lead.niche]} in ${lead.area}`}
          >
            <Button asChild>
              <Link href={`/app/leads/${lead.id}/call`}>Call</Link>
            </Button>
          </Row>
        ))}
      </ul>
    </Panel>
  );
}

function MoneyCards({ data }: { data: Dashboard }) {
  const [main, ...others] = data.money;
  const rate = data.contacted ? Math.round((data.won / data.contacted) * 100) : null;
  const cards = [
    {
      label: "Open deals",
      value: formatMoney(main.pipeline, main.currency),
      note: main.pipeline ? "Value you set on leads" : "Set a value on a lead to see it here",
    },
    { label: "Collected", value: formatMoney(main.collected, main.currency), note: "Deposits and full payments" },
    { label: "Still to come", value: formatMoney(main.pending, main.currency), note: "Balances after a deposit" },
    {
      label: "Won",
      value: rate === null ? "None yet" : `${rate}%`,
      note: rate === null ? "Contact a lead to start" : `${data.won} of ${data.contacted} contacted`,
    },
  ];
  return (
    <section aria-label="Money" className="flex flex-col gap-2">
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(({ label, value, note }) => (
          <div key={label} className="flex flex-col gap-1 rounded-3xl bg-card p-5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-[1.7rem] leading-tight font-medium tracking-[-0.04em] break-words tabular-nums">
              {value}
            </dd>
            <dd className="text-sm text-muted-foreground">{note}</dd>
          </div>
        ))}
      </dl>
      {others.length > 0 && (
        <p className="px-1 text-sm text-muted-foreground">
          Not included:{" "}
          {others
            .map(
              ({ currency, pipeline, collected }) =>
                `${formatMoney(pipeline, currency)} open and ${formatMoney(collected, currency)} collected`,
            )
            .join(", ")}
          .
        </p>
      )}
    </section>
  );
}

function Pipeline({ data }: { data: Dashboard }) {
  const stages = LEAD_STATUSES.filter((status) => status !== "ARCHIVED");
  return (
    <nav aria-label="Leads by stage" className="-mx-4 [scrollbar-width:none] overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex min-w-max gap-1">
        {stages.map((status) => {
          const total = data.status_counts[status];
          return (
            <li key={status} className="flex-1">
              <Link
                href={`/app/leads?status=${status}`}
                className="group flex flex-col gap-2 rounded-2xl p-2 transition-colors duration-300 hover:bg-card"
              >
                <span
                  className={`h-1.5 rounded-full transition-colors duration-300 ${total ? "bg-primary" : "bg-border"}`}
                  aria-hidden="true"
                />
                <span
                  className={`text-lg leading-none font-medium tabular-nums ${total ? "" : "text-muted-foreground"}`}
                >
                  {total}
                </span>
                <span className="text-sm whitespace-nowrap text-muted-foreground">{STATUS_LABELS[status]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function NextUp({ data }: { data: Dashboard }) {
  const { replies, ready, follow_ups_due, status_counts: counts } = data;
  const isQuiet = !replies.length && !ready.length && !follow_ups_due && !counts.FOUND;
  return (
    <Panel title="Next up" className="gap-2">
      {isQuiet && (
        <p className="text-muted-foreground">Nothing is waiting for you. Find a few more businesses to contact.</p>
      )}
      <ul>
        {replies.map((lead) => (
          <Row key={lead.id} lead={lead} note={`Replied. ${NICHE_LABELS[lead.niche]} in ${lead.area}`}>
            <Button asChild>
              <Link href={`/app/leads/${lead.id}`}>Open</Link>
            </Button>
          </Row>
        ))}
        {follow_ups_due > 0 && (
          <li className="flex items-center justify-between gap-4 border-b py-3.5 last:border-0">
            <div>
              <p className="font-medium">{count(follow_ups_due, "One follow-up is due", "follow-ups are due")}</p>
              <p className="text-sm text-muted-foreground">A short message often gets the reply</p>
            </div>
            <Button asChild variant="outline">
              <Link href="/app/follow-ups">See them</Link>
            </Button>
          </li>
        )}
        {ready.map((lead) => (
          <Row key={lead.id} lead={lead} note={`Preview ready. ${NICHE_LABELS[lead.niche]} in ${lead.area}`}>
            <Button asChild variant="outline">
              <Link href={`/app/leads/${lead.id}/message`}>Message</Link>
            </Button>
          </Row>
        ))}
        {counts.FOUND > 0 && (
          <li className="flex items-center justify-between gap-4 border-b py-3.5 last:border-0">
            <div>
              <p className="font-medium">
                {count(counts.FOUND, "One lead has no preview yet", "leads have no preview yet")}
              </p>
              <p className="text-sm text-muted-foreground">Check the facts, then make the preview</p>
            </div>
            <Button asChild variant="outline">
              <Link href="/app/leads?status=FOUND">See them</Link>
            </Button>
          </li>
        )}
      </ul>
      {isQuiet && (
        <Button asChild className="self-start">
          <Link href="/app/find">Find leads</Link>
        </Button>
      )}
    </Panel>
  );
}

function Row({ lead, note, children }: { lead: Lead; note: string; children: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-4 border-b py-3.5 last:border-0">
      <Link href={`/app/leads/${lead.id}`} className="min-w-0 flex-1">
        <span className="block truncate font-medium">{lead.business_name}</span>
        <span className="block truncate text-sm text-muted-foreground">{note}</span>
      </Link>
      {children}
    </li>
  );
}

function NextCall({ lead }: { lead: Lead | undefined }) {
  if (!lead) return null;
  return (
    <Link
      href={`/app/leads/${lead.id}`}
      className="group flex flex-col gap-4 rounded-3xl bg-foreground p-6 text-background"
    >
      <span className="flex items-center justify-between text-background/70">
        {lead.call_at && isPast(lead.call_at) ? "This call time has passed" : "Next call"}
        <ArrowRightIcon className="size-4 transition-transform duration-500 ease-settle group-hover:translate-x-1" />
      </span>
      <span>
        <span className="block text-xl leading-snug font-medium tracking-[-0.03em]">
          {lead.call_at ? formatCall(lead.call_at) : "No time set"}
        </span>
        <span className="text-background/70">{lead.business_name}</span>
      </span>
    </Link>
  );
}

function Recent({ data }: { data: Dashboard }) {
  if (data.recent.length === 0) return null;
  return (
    <Panel title="Recent activity" className="gap-3">
      <ol className="flex flex-col gap-3.5">
        {data.recent.map((event) => (
          <li key={event.id} className="flex items-start justify-between gap-4 text-[15px]">
            <Link href={`/app/leads/${event.lead_id}`} className="min-w-0">
              <span className="block truncate font-medium">{event.business_name}</span>
              <span className="text-muted-foreground">{describeEvent(event)}</span>
            </Link>
            <span className="shrink-0 text-sm text-muted-foreground">{timeAgo(event.created_at)}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
