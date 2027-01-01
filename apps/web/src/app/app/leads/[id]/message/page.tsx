"use client";

import { MessageCircleQuestionIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";

import { AskScript } from "@/components/app/ask-script";
import { ObjectionList } from "@/components/app/objection-list";
import { EmptyState, LoadFailed } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { photoUrl } from "@/lib/api";
import { copyText } from "@/lib/copy-text";
import { CHANNEL_LABELS, formatPhone } from "@/lib/labels";
import {
  useLead,
  usePhotos,
  usePitchDraft,
  usePreview,
  useProfile,
  useQuickPreview,
  useRecordPitch,
} from "@/lib/queries";
import { CHANNELS, type Channel, type Lead, type LeadStatus, type PitchDraft, type PitchKind } from "@/lib/types";

function addressFor(lead: Lead, channel: Channel): string | null {
  switch (channel) {
    case "whatsapp":
      return lead.phone && formatPhone(lead.phone);
    case "instagram":
      return lead.instagram_handle && `@${lead.instagram_handle}`;
    case "facebook":
      return lead.facebook_url && "their Facebook page";
    case "email":
      return lead.email;
  }
}

function linkFor(lead: Lead, channel: Channel, subject: string, message: string): string {
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/${lead.phone}?text=${encodeURIComponent(message)}`;
    case "instagram":
      return `https://ig.me/m/${lead.instagram_handle}`;
    case "facebook":
      return lead.facebook_url ?? "";
    case "email":
      return `mailto:${lead.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  }
}

const KINDS: { value: PitchKind; label: string }[] = [
  { value: "opener", label: "First message" },
  { value: "first", label: "Send the preview" },
  { value: "follow_up", label: "Follow-up" },
];

const TALKING: LeadStatus[] = ["REPLIED", "CALL_BOOKED"];

const NOTES: Record<PitchKind, string> = {
  opener: "One problem and one question. Send the preview when they answer.",
  first: "Read it once and make it sound like you.",
  follow_up: "Two follow-ups are enough. After that, move on.",
};

/** These chats cannot be opened with the text already in them, so it is copied first. */
const PASTED: Channel[] = ["instagram", "facebook"];

export default function MessagePage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const { data: lead } = useLead(id);
  const { data: profile } = useProfile();
  if (!lead || !profile) return <Skeleton className="h-96 rounded-3xl" aria-label="Loading" />;

  const reachable = CHANNELS.filter((channel) => addressFor(lead, channel));
  if (reachable.length === 0) {
    return (
      <EmptyState title="No way to reach them yet" text="Add a phone number, an email or a social page to this lead.">
        <Button asChild>
          <Link href={`/app/leads/${id}`}>Edit the lead</Link>
        </Button>
      </EmptyState>
    );
  }
  const asked = KINDS.find(({ value }) => value === params.get("kind"))?.value;
  const isTalking = TALKING.includes(lead.status);
  // Nobody can follow up on a message that was never sent, such as after a call without an answer.
  const next: PitchKind = isTalking ? "first" : lead.last_pitched_at ? "follow_up" : "opener";
  return (
    <Outreach
      lead={lead}
      reachable={reachable}
      firstChannel={reachable.includes(profile.channel) ? profile.channel : reachable[0]}
      firstKind={asked ?? next}
    />
  );
}

function Outreach({
  lead,
  reachable,
  firstChannel,
  firstKind,
}: {
  lead: Lead;
  reachable: Channel[];
  firstChannel: Channel;
  firstKind: PitchKind;
}) {
  const [kind, setKind] = useState(firstKind);
  const [channel, setChannel] = useState(firstChannel);
  const [justSent, setJustSent] = useState(false);
  const { data: draft, error, refetch } = usePitchDraft(lead.id, kind, channel);
  const history = useRecordPitch(lead.id);
  const quick = useQuickPreview(lead.id);

  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!draft) return <Skeleton className="h-96 rounded-3xl" aria-label="Loading" />;
  const needsPreview = kind === "first" && !draft.preview_url;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={kind} onValueChange={(value) => setKind(value as PitchKind)}>
            <TabsList className="h-11! rounded-full bg-transparent p-0">
              {KINDS.map(({ value, label }) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="h-full rounded-full px-3 text-[15px] shadow-none data-[state=active]:bg-foreground data-[state=active]:text-background sm:px-4"
                >
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <ToggleGroup
            type="single"
            aria-label="Send with"
            value={channel}
            onValueChange={(value) => value && setChannel(value as Channel)}
            className="rounded-full bg-card p-1"
          >
            {reachable.map((name) => (
              <ToggleGroupItem
                key={name}
                value={name}
                className="h-9 rounded-full! px-3 text-[15px] data-[state=on]:bg-background data-[state=on]:shadow-sm sm:px-4"
              >
                {CHANNEL_LABELS[name]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <ReplyHelp lead={lead} />
      </div>
      {draft.missing_checks.length > 0 && (
        <p role="note" className="rounded-3xl bg-card p-5">
          Not confirmed yet: {draft.missing_checks.join(", ")}.{" "}
          <Link href={`/app/leads/${lead.id}`} className="font-medium text-primary underline underline-offset-4">
            Check the lead
          </Link>
        </p>
      )}
      {needsPreview ? (
        <EmptyState
          title="They have no preview yet"
          text="FirstLook can make one from what it knows, and put it online for you to send. You can change it at any time."
        >
          <Button disabled={quick.isPending} onClick={() => quick.mutate(undefined)}>
            {quick.isPending ? "Making it" : "Make it now"}
          </Button>
          <Button asChild variant="outline">
            <Link href={`/app/leads/${lead.id}/preview`}>Edit it first</Link>
          </Button>
        </EmptyState>
      ) : (
        <Composer
          kind={kind}
          key={`${channel}-${kind}-${draft.message}`}
          lead={lead}
          channel={channel}
          draft={draft}
          onOpen={() => history.record.mutate({ kind, channel }, { onSuccess: () => setJustSent(true) })}
        />
      )}
      {justSent && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-card p-5">
          <div>
            <p className="font-medium">Marked as sent today</p>
            <p className="text-muted-foreground">If you did not send it in the end, undo this.</p>
          </div>
          <Button
            variant="outline"
            disabled={history.undo.isPending}
            onClick={() => history.undo.mutate(undefined, { onSuccess: () => setJustSent(false) })}
          >
            Undo
          </Button>
        </div>
      )}
    </div>
  );
}

function ReplyHelp({ lead }: { lead: Lead }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost">
          <MessageCircleQuestionIcon /> They replied?
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full gap-0 overflow-y-auto rounded-l-3xl border-0 p-2 sm:max-w-lg">
        <SheetHeader className="p-6 pb-0">
          <SheetTitle className="text-2xl font-medium tracking-[-0.04em]">What did they say?</SheetTitle>
          <SheetDescription className="text-base">
            {lead.deal_value ? "Filled in with this deal's price." : "Set a price in the Deal tab to fill it in here."}
          </SheetDescription>
        </SheetHeader>
        <div className="workspace flex flex-col gap-4 p-6 pt-4">
          <AskScript leadId={lead.id} way="message" />
          <ObjectionList terms={{ price: lead.deal_value, depositPercent: 50, currency: lead.currency }} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Composer({
  kind,
  lead,
  channel,
  draft,
  onOpen,
}: {
  kind: PitchKind;
  lead: Lead;
  channel: Channel;
  draft: PitchDraft;
  onOpen: () => void;
}) {
  const { data: photos } = usePhotos(lead.id);
  const [subject, setSubject] = useState(draft.subject);
  const [message, setMessage] = useState(draft.message);
  const link = draft.preview_url ?? "";
  // Reading a preview makes one when there is none, so it is read only when this message carries it.
  const { data: preview } = usePreview(lead.id, Boolean(link));
  const hasLink = message.includes(link);
  const isPasted = PASTED.includes(channel);
  const cover = preview?.content.photo_ids.find((id) => photos?.some((photo) => photo.id === id));

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[1.2fr_1fr]">
      <div className="flex flex-col gap-4">
        {channel === "email" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="subject">Subject</Label>
            <Input id="subject" maxLength={150} value={subject} onChange={(event) => setSubject(event.target.value)} />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="message">Message to {addressFor(lead, channel)}</Label>
          <Textarea
            id="message"
            rows={11}
            maxLength={3000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            aria-describedby="message-note"
            className="rounded-3xl p-5 text-[17px] leading-relaxed"
          />
          <p id="message-note" aria-live="polite" className={hasLink ? "text-muted-foreground" : "text-destructive"}>
            {hasLink ? NOTES[kind] : `The preview link is missing. Add ${link}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="lg">
            <a
              href={linkFor(lead, channel, subject, message)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (isPasted) void copyText(message, "Message copied. Paste it in the chat.");
                onOpen();
              }}
            >
              {isPasted ? "Copy and open" : "Open"} {CHANNEL_LABELS[channel]}
            </a>
          </Button>
          {!isPasted && (
            <Button size="lg" variant="outline" onClick={() => void copyText(message, "Message copied")}>
              Copy message
            </Button>
          )}
        </div>
        <p className="text-muted-foreground">Nothing goes out until you press send there yourself.</p>
      </div>
      <figure className="flex flex-col gap-3 rounded-3xl bg-card p-5 sm:p-6">
        <figcaption className="text-muted-foreground">What they will see</figcaption>
        <div className="max-w-sm overflow-hidden rounded-3xl rounded-bl-md bg-background p-2">
          {link && (
            <div className="overflow-hidden rounded-[1.1rem] bg-card">
              {cover && (
                // eslint-disable-next-line @next/next/no-img-element -- already resized by the API
                <img src={photoUrl(cover, 640)} alt="" className="aspect-[2/1] w-full object-cover" />
              )}
              <div className="px-4 py-3 leading-snug">
                <p className="font-medium">
                  {lead.business_name}, {lead.area}
                </p>
                <p className="text-muted-foreground">{preview?.content.headline}</p>
              </div>
            </div>
          )}
          <p className="p-3 leading-relaxed break-words whitespace-pre-wrap">{message}</p>
        </div>
      </figure>
    </div>
  );
}
