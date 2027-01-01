"use client";

import { PhoneIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { AskScript } from "@/components/app/ask-script";
import { EmptyState } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { callScript } from "@/lib/call-script";
import { formatPhone } from "@/lib/labels";
import { useLead, usePreviews, useProfile, useRecordCall } from "@/lib/queries";
import type { CallOutcome, Lead } from "@/lib/types";

export default function CallPage() {
  const { id } = useParams<{ id: string }>();
  const { data: lead } = useLead(id);
  const { data: profile } = useProfile();
  const { data: previews } = usePreviews();
  if (!lead || !profile) return <Skeleton className="h-96 rounded-3xl" aria-label="Loading" />;
  if (!lead.phone) {
    return (
      <EmptyState title="No number to call" text="Add a phone number to this lead, or send a message instead.">
        <Button asChild>
          <Link href={`/app/leads/${id}/message`}>Write a message</Link>
        </Button>
      </EmptyState>
    );
  }
  const hasPreview = Boolean(previews?.some((preview) => preview.lead_id === id && preview.is_published));
  return (
    <div className="grid items-start gap-8 xl:grid-cols-[1.6fr_1fr]">
      <ol aria-label="Call script" className="flex flex-col gap-3">
        {callScript(lead, profile, hasPreview).map(({ title, say, note }, index) => (
          <li key={title} className="flex flex-col gap-3 rounded-3xl bg-card p-5 sm:p-6">
            <h2 className="font-medium">
              <span className="mr-2 text-primary tabular-nums">{index + 1}</span>
              {title}
            </h2>
            {say.map((line) => (
              <p key={line} className="text-lg leading-relaxed text-pretty">
                “{line}”
              </p>
            ))}
            <p className="text-muted-foreground">{note}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-6 max-xl:contents xl:sticky xl:top-24">
        <CallResult lead={lead} phone={lead.phone} />
        <AskScript leadId={id} way="call" />
      </div>
    </div>
  );
}

const OUTCOMES: { value: CallOutcome; label: string }[] = [
  { value: "interested", label: "Interested" },
  { value: "call_back", label: "Call again" },
  { value: "no_answer", label: "No answer" },
  { value: "not_interested", label: "Not interested" },
];

const NEXT: Record<CallOutcome, string> = {
  interested: "Good. Send the preview while they still remember you.",
  call_back: "Saved. The call is on your home page.",
  no_answer: "Saved. You will get a reminder tomorrow.",
  not_interested: "Saved and archived. On to the next one.",
};

function CallResult({ lead, phone }: { lead: Lead; phone: string }) {
  const record = useRecordCall(lead.id);
  const [isBooking, setIsBooking] = useState(false);
  const [when, setWhen] = useState("");
  const saved = record.isSuccess ? record.variables.outcome : null;

  function choose(outcome: CallOutcome) {
    setIsBooking(outcome === "call_back");
    if (outcome !== "call_back") record.mutate({ outcome });
  }

  return (
    <section aria-label="This call" className="order-first flex flex-col gap-5 rounded-3xl bg-card p-5 sm:p-6">
      <Button asChild size="lg" className="self-start">
        <a href={`tel:+${phone}`}>
          <PhoneIcon /> Call {formatPhone(phone)}
        </a>
      </Button>
      <div className="flex flex-col gap-3">
        <h2 className="font-medium">How did it go?</h2>
        <div className="grid grid-cols-2 gap-2">
          {OUTCOMES.map(({ value, label }) => (
            <Button
              key={value}
              variant="outline"
              disabled={record.isPending}
              aria-pressed={value === "call_back" ? isBooking : undefined}
              onClick={() => choose(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {isBooking && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            record.mutate(
              { outcome: "call_back", call_at: when ? new Date(when).toISOString() : undefined },
              { onSuccess: () => setIsBooking(false) },
            );
          }}
        >
          <Label htmlFor="call-at">When did they say?</Label>
          <Input id="call-at" type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />
          <Button className="self-start" disabled={record.isPending}>
            Save the time
          </Button>
        </form>
      )}
      {saved && !isBooking && (
        <div role="status" className="flex flex-col items-start gap-3">
          <p>{NEXT[saved]}</p>
          {saved === "interested" && (
            <Button asChild>
              <Link href={`/app/leads/${lead.id}/message?kind=first`}>Send the preview</Link>
            </Button>
          )}
          {saved === "no_answer" && (
            <Button asChild variant="outline">
              <Link href={`/app/leads/${lead.id}/message`}>Send a message instead</Link>
            </Button>
          )}
          {saved === "not_interested" && (
            <Button asChild variant="outline">
              <Link href="/app">Next business</Link>
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
