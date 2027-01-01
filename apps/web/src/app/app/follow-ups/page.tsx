"use client";

import Link from "next/link";
import { toast } from "sonner";

import { EmptyState, LoadFailed, PageTitle, Panel } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import { daysAgo, formatDay, timeAgo } from "@/lib/labels";
import { useChangeFollowUp, useFollowUps, useUpdateLead } from "@/lib/queries";
import type { FollowUpItem } from "@/lib/types";

const DAY = 86_400_000;

function advice({ lead, views, last_viewed_at }: FollowUpItem): string {
  if (lead.follow_up_step >= 3) return "You have tried enough. Archive this one and move on.";
  if (last_viewed_at) {
    const times = views === 1 ? "once" : `${views} times`;
    return `They opened the preview ${times}, last ${timeAgo(last_viewed_at)}.`;
  }
  return lead.last_pitched_at
    ? `Contacted ${daysAgo(lead.last_pitched_at)}. No reply yet.`
    : "They did not answer your call. Try again, or send a message.";
}

export default function FollowUpsPage() {
  const { data, error, refetch } = useFollowUps();
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-96 rounded-3xl" aria-label="Loading" />;
  return (
    <div className="flex flex-col gap-6">
      <PageTitle text="Reminders come 3 and 7 days after a message, and the day after a call nobody answered. They stop when they reply.">
        Follow-ups
      </PageTitle>
      {data.due.length === 0 && data.upcoming.length === 0 ? (
        <EmptyState
          title="No reminders yet"
          text="Call or message a business, and FirstLook will remind you to follow up."
        >
          <Button asChild>
            <Link href="/app/leads?status=PREVIEW_READY">See ready previews</Link>
          </Button>
        </EmptyState>
      ) : (
        <>
          <Panel title={data.due.length ? `Due now (${data.due.length})` : "Nothing is due today"} className="gap-1">
            <ul>
              {data.due.map((item) => (
                <DueRow key={item.lead.id} item={item} />
              ))}
            </ul>
          </Panel>
          {data.upcoming.length > 0 && (
            <section className="flex flex-col gap-1 px-1">
              <h2 className="text-lg font-medium tracking-[-0.02em]">Coming up</h2>
              <ul>
                {data.upcoming.map((item) => (
                  <li
                    key={item.lead.id}
                    className="flex items-center justify-between gap-4 border-b py-3.5 last:border-0"
                  >
                    <Link href={`/app/leads/${item.lead.id}`} className="min-w-0">
                      <span className="block truncate font-medium">{item.lead.business_name}</span>
                      <span className="text-sm text-muted-foreground">{advice(item)}</span>
                    </Link>
                    <span className="shrink-0 text-muted-foreground">
                      {item.lead.follow_up_at && formatDay(item.lead.follow_up_at)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function DueRow({ item }: { item: FollowUpItem }) {
  const { lead } = item;
  const change = useChangeFollowUp(lead.id);
  const update = useUpdateLead(lead.id);
  const isLast = lead.follow_up_step >= 3;
  const later = (days: number) =>
    change.mutate(new Date(Date.now() + days * DAY).toISOString(), {
      onSuccess: () => toast.success(days === 1 ? "Moved to tomorrow" : `Moved by ${days} days`),
    });
  const archive = () =>
    update.mutate(
      { status: "ARCHIVED" },
      {
        onSuccess: () => toast.success(`${lead.business_name} was archived`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b py-4 last:border-0">
      <Link href={`/app/leads/${lead.id}`} className="min-w-0 flex-1 basis-64">
        <span className="block truncate font-medium">{lead.business_name}</span>
        <span className="text-[15px] text-muted-foreground">{advice(item)}</span>
      </Link>
      <div className="flex gap-1">
        {isLast ? (
          <Button variant="outline" disabled={update.isPending} onClick={archive}>
            Archive
          </Button>
        ) : (
          <Button asChild>
            {lead.last_pitched_at ? (
              <Link href={`/app/leads/${lead.id}/message?kind=follow_up`}>Follow up</Link>
            ) : (
              <Link href={`/app/leads/${lead.id}/call`}>Call again</Link>
            )}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" disabled={change.isPending}>
              Later
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="rounded-2xl p-1.5 [&_[role=menuitem]]:h-10 [&_[role=menuitem]]:rounded-xl"
          >
            <DropdownMenuItem onSelect={() => later(1)}>Tomorrow</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => later(3)}>In 3 days</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => later(7)}>In a week</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => change.mutate(null, { onSuccess: () => toast.success("Reminders stopped") })}
            >
              Stop reminders
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}
