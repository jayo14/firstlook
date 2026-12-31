"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { cn } from "cn";
import { GripVerticalIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/api";
import { formatDay, formatMoney, isPast, OPPORTUNITY_LABELS, STATUS_LABELS } from "@/lib/labels";
import { useMoveLead } from "@/lib/queries";
import { LEAD_STATUSES, type Lead, type LeadStatus } from "@/lib/types";

const STAGES = LEAD_STATUSES.filter((status) => status !== "ARCHIVED");

export function LeadBoard({ leads, total }: { leads: Lead[]; total: number }) {
  const [dragged, setDragged] = useState<Lead | null>(null);
  const move = useMoveLead();
  const id = useId();
  const sensors = useSensors(
    // A small distance or a short press first, so a click still opens the lead and a swipe still scrolls.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  // Show the card in its new column at once. It returns by itself if saving fails.
  const moving = move.isPending ? move.variables : null;
  const stageOf = (lead: Lead) => (moving?.id === lead.id ? moving.status : lead.status);

  function drop({ active, over }: DragEndEvent) {
    setDragged(null);
    const lead = leads.find((item) => item.id === active.id);
    const status = over?.id as LeadStatus | undefined;
    if (!lead || !status || status === lead.status) return;
    move.mutate({ id: lead.id, status }, { onError: (error) => toast.error(errorMessage(error)) });
  }

  return (
    <DndContext
      id={id}
      sensors={sensors}
      onDragStart={({ active }) => setDragged(leads.find((lead) => lead.id === active.id) ?? null)}
      onDragEnd={drop}
      onDragCancel={() => setDragged(null)}
    >
      {total > leads.length && (
        <p className="mb-3 text-muted-foreground">
          Showing the newest {leads.length} of {total}. Use the filters to see the others.
        </p>
      )}
      <div className="-mx-4 overflow-x-auto px-4 pb-3 md:-mx-8 md:px-8">
        <div className="flex min-w-max items-stretch gap-2">
          {STAGES.map((status) => (
            <Column key={status} status={status} leads={leads.filter((lead) => stageOf(lead) === status)} />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="w-60 rotate-2 rounded-2xl bg-background p-3.5 shadow-float">
            <CardText lead={dragged} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function Column({ status, leads }: { status: LeadStatus; leads: Lead[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const values = leads.filter((lead) => lead.deal_value !== null);
  const currency = values[0]?.currency;
  const sameCurrency = values.every((lead) => lead.currency === currency);
  return (
    <section
      ref={setNodeRef}
      aria-label={STATUS_LABELS[status]}
      className={cn(
        "flex min-h-96 w-64 flex-col gap-2 rounded-3xl bg-card p-2.5 transition-shadow duration-300",
        isOver && "ring-2 ring-primary",
      )}
    >
      <div className="flex items-baseline justify-between gap-2 px-2 pt-1.5">
        <h2 className="font-medium">
          {STATUS_LABELS[status]} <span className="font-normal text-muted-foreground">{leads.length}</span>
        </h2>
        {currency && sameCurrency && (
          <span className="text-sm text-muted-foreground tabular-nums">
            {formatMoney(
              values.reduce((sum, lead) => sum + (lead.deal_value ?? 0), 0),
              currency,
            )}
          </span>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {leads.map((lead) => (
          <Card key={lead.id} lead={lead} />
        ))}
      </ul>
    </section>
  );
}

function Card({ lead }: { lead: Lead }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: lead.id });
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      className={cn("group relative rounded-2xl bg-background p-3.5 pr-9", isDragging && "opacity-40")}
    >
      <Link href={`/app/leads/${lead.id}`} draggable={false} className="block">
        <CardText lead={lead} />
      </Link>
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        type="button"
        aria-label={`Move ${lead.business_name}. Press space, then use the arrow keys.`}
        className="absolute top-2 right-1 flex size-8 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground opacity-60 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <GripVerticalIcon className="size-4" />
      </button>
    </li>
  );
}

function CardText({ lead }: { lead: Lead }) {
  const due = lead.follow_up_at && isPast(lead.follow_up_at);
  return (
    <>
      <span className="block leading-snug font-medium">{lead.business_name}</span>
      <span className="block text-sm text-muted-foreground">
        {OPPORTUNITY_LABELS[lead.opportunity]} in {lead.area}
      </span>
      {(lead.deal_value !== null || lead.follow_up_at) && (
        <span className="mt-2 flex items-center justify-between gap-2 text-sm">
          <span className="font-medium tabular-nums">
            {lead.deal_value !== null && formatMoney(lead.deal_value, lead.currency)}
          </span>
          {lead.follow_up_at && (
            <span className={due ? "font-medium text-primary" : "text-muted-foreground"}>
              {due ? "Follow up now" : `Follow up ${formatDay(lead.follow_up_at)}`}
            </span>
          )}
        </span>
      )}
    </>
  );
}
