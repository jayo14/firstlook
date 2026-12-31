"use client";

import { describeEvent, timeAgo } from "@/lib/labels";
import { useLeadEvents } from "@/lib/queries";

export function ActivityLog({ leadId }: { leadId: string }) {
  const { data: events = [] } = useLeadEvents(leadId);
  if (events.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium tracking-[-0.02em]">Activity</h2>
      <ol className="max-h-96 overflow-y-auto">
        {events.map((event, index) => (
          <li key={event.id} className="relative flex justify-between gap-4 pb-4 pl-6 last:pb-0">
            {index < events.length - 1 && (
              <span className="absolute top-3 bottom-0 left-[5px] w-px bg-border" aria-hidden="true" />
            )}
            <span
              className={`absolute top-1.5 left-0 size-[11px] rounded-full ${index === 0 ? "bg-primary" : "bg-input"}`}
              aria-hidden="true"
            />
            <span>{describeEvent(event)}</span>
            <span className="shrink-0 text-sm text-muted-foreground">{timeAgo(event.created_at)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
