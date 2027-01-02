"use client";

import { cn } from "cn";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ActivityLog } from "@/components/app/activity-log";
import { LeadSheet } from "@/components/app/lead-form";
import { Panel } from "@/components/app/page-parts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api";
import { CALL_STATUS_LABELS, formatPhone, WEBSITE_STATUS_LABELS } from "@/lib/labels";
import { useDeleteLead, useUpdateLead } from "@/lib/queries";
import type { Lead } from "@/lib/types";
import { useDrafts } from "@/stores/drafts";

/** The value a datetime-local input needs, in the person's own time zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function Details({ lead }: { lead: Lead }) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateLead(lead.id);
  const rows = [
    ["Phone", lead.phone && formatPhone(lead.phone)],
    ["Email", lead.email],
    ["Instagram", lead.instagram_handle && `@${lead.instagram_handle}`],
    ["Facebook", lead.facebook_url?.replace(/^https?:\/\/(www\.)?/, "")],
    ["Old website", lead.existing_url?.replace(/^https?:\/\/(www\.)?/, "")],
    ["Status", WEBSITE_STATUS_LABELS[lead.website_status]],
    ["Last call", CALL_STATUS_LABELS[lead.call_outcome ?? "not_called"]],
  ] as const;
  return (
    <Panel
      title="Contact"
      action={
        <Button variant="ghost" className="-mr-3" onClick={() => setEditing(true)}>
          Edit details
        </Button>
      }
    >
      <dl className="flex flex-col gap-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-5">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className={cn("min-w-0 text-right break-words", !value && "text-muted-foreground")}>
              {value || "None"}
            </dd>
          </div>
        ))}
      </dl>
      <LeadSheet
        open={editing}
        onOpenChange={setEditing}
        title="Edit details"
        lead={lead}
        save={async (values) => {
          await update.mutateAsync(values);
          setEditing(false);
          toast.success("Details saved");
        }}
      />
    </Panel>
  );
}

function Notes({ lead }: { lead: Lead }) {
  const [notes, setNotes] = useState(lead.notes);
  const update = useUpdateLead(lead.id);
  const changed = notes.trim() !== lead.notes;
  const state = update.isPending
    ? "Saving"
    : update.isError
      ? errorMessage(update.error)
      : changed
        ? "Not saved"
        : "Saved";
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="notes" className="text-lg font-medium tracking-[-0.02em]">
        Notes
      </Label>
      <Textarea
        id="notes"
        rows={5}
        maxLength={4000}
        placeholder="What they said, who to ask for, when to call"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        onBlur={() => changed && update.mutate({ notes })}
        aria-describedby="notes-state"
      />
      <p id="notes-state" aria-live="polite" className="text-sm text-muted-foreground">
        {state}
      </p>
    </div>
  );
}

function CallTime({ lead }: { lead: Lead }) {
  const update = useUpdateLead(lead.id);
  function change(value: string) {
    update.mutate(
      { call_at: value ? new Date(value).toISOString() : null },
      { onError: (error) => toast.error(errorMessage(error)) },
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="call-at" className="text-lg font-medium tracking-[-0.02em]">
        Call time
      </Label>
      <Input
        key={lead.call_at}
        id="call-at"
        type="datetime-local"
        defaultValue={toLocalInput(lead.call_at)}
        onBlur={(event) => event.target.value !== toLocalInput(lead.call_at) && change(event.target.value)}
      />
    </div>
  );
}

function DeleteLead({ lead }: { lead: Lead }) {
  const router = useRouter();
  const remove = useDeleteLead(lead.id);
  const discard = useDrafts((state) => state.discard);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className="self-start text-destructive hover:text-destructive">
          Delete lead
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-[2rem]">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-2xl font-medium tracking-[-0.03em]">
            Delete {lead.business_name}?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            This removes the lead, its photos and its preview page. The link you sent will stop working. You cannot undo
            it. To keep the record, set the status to Archived.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              remove.mutate(undefined, {
                onSuccess: () => {
                  discard(lead.id);
                  toast.success(`${lead.business_name} was deleted`);
                  router.replace("/app/leads");
                },
              })
            }
          >
            Delete lead
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function LeadSide({ lead }: { lead: Lead }) {
  return (
    <aside className="flex flex-col gap-7">
      <Details lead={lead} />
      {lead.status === "CALL_BOOKED" && <CallTime lead={lead} />}
      <Notes lead={lead} />
      <ActivityLog leadId={lead.id} />
      <DeleteLead lead={lead} />
    </aside>
  );
}
