"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, LoadFailed } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatPhone } from "@/lib/labels";
import { useLead, usePhotos, usePitchDraft, usePreview, useRecordPitch } from "@/lib/queries";
import { photoUrl } from "@/lib/api";
import type { PitchDraft, PitchKind } from "@/lib/types";

export default function PitchPage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const [kind, setKind] = useState<PitchKind>(params.get("kind") === "follow_up" ? "follow_up" : "first");
  const { data: draft, error, refetch } = usePitchDraft(id, kind);
  const history = useRecordPitch(id);
  const [justPitched, setJustPitched] = useState(false);

  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!draft) return <Skeleton className="h-96 rounded-[2rem]" aria-label="Loading" />;
  if (!draft.preview_url) {
    return (
      <EmptyState title="Publish a preview first" text="The message needs a link the business can open.">
        <Button asChild>
          <Link href={`/app/leads/${id}/preview`}>Go to the preview</Link>
        </Button>
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <Tabs value={kind} onValueChange={(value) => setKind(value as PitchKind)}>
        <TabsList className="h-12! rounded-full bg-transparent p-0">
          {(["first", "follow_up"] as const).map((value) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-full rounded-full px-5 text-base shadow-none data-[state=active]:bg-foreground data-[state=active]:text-background"
            >
              {value === "first" ? "First message" : "Follow up"}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {draft.missing_checks.length > 0 && (
        <p role="note" className="rounded-3xl bg-card p-6 text-lg">
          Not confirmed yet: {draft.missing_checks.join(", ").toLowerCase()}.{" "}
          <Link href={`/app/leads/${id}`} className="font-medium text-primary underline underline-offset-4">
            Check the lead
          </Link>
        </p>
      )}
      <Composer
        key={`${kind}-${draft.message}`}
        leadId={id}
        draft={draft}
        onOpen={() => history.record.mutate(kind, { onSuccess: () => setJustPitched(true) })}
      />
      {justPitched && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-card p-6">
          <div>
            <p className="text-lg font-medium">Marked as pitched today</p>
            <p className="text-muted-foreground">If you did not press send in WhatsApp, undo this.</p>
          </div>
          <Button
            variant="outline"
            disabled={history.undo.isPending}
            onClick={() => history.undo.mutate(undefined, { onSuccess: () => setJustPitched(false) })}
          >
            Undo
          </Button>
        </div>
      )}
    </div>
  );
}

function Composer({ leadId, draft, onOpen }: { leadId: string; draft: PitchDraft; onOpen: () => void }) {
  const { data: lead } = useLead(leadId);
  const { data: preview } = usePreview(leadId);
  const { data: photos } = usePhotos(leadId);
  const [message, setMessage] = useState(draft.message);
  const link = draft.preview_url ?? "";
  const hasLink = message.includes(link);
  const cover = preview?.content.photo_ids.find((id) => photos?.some((photo) => photo.id === id));

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Message copied");
    } catch {
      toast.error("Your browser blocked copying. Select the message and copy it.");
    }
  }

  return (
    <div className="grid items-start gap-10 xl:grid-cols-[1.2fr_1fr] xl:gap-16">
      <div className="flex flex-col gap-4">
        <label htmlFor="message" className="text-2xl font-medium tracking-[-0.03em]">
          Message to {formatPhone(draft.phone)}
        </label>
        <Textarea
          id="message"
          rows={12}
          maxLength={3000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          aria-describedby="message-note"
          className="rounded-3xl p-5 text-lg leading-relaxed"
        />
        <p id="message-note" aria-live="polite" className={hasLink ? "text-muted-foreground" : "text-destructive"}>
          {hasLink ? "Read it once and make it sound like you." : `The preview link is missing. Add ${link}`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="lg">
            <a
              href={`https://wa.me/${draft.phone}?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onOpen}
            >
              Open WhatsApp
            </a>
          </Button>
          <Button size="lg" variant="outline" onClick={() => void copy()}>
            Copy message
          </Button>
        </div>
        <p className="text-muted-foreground">WhatsApp opens with this ready. Nothing goes out until you press send.</p>
      </div>
      <figure className="flex flex-col gap-4 rounded-[2rem] bg-secondary p-6 sm:p-8">
        <figcaption className="text-muted-foreground">What they will see</figcaption>
        <div className="max-w-sm overflow-hidden rounded-3xl rounded-bl-md bg-card p-2">
          <div className="overflow-hidden rounded-[1.1rem] bg-muted">
            {cover && (
              // eslint-disable-next-line @next/next/no-img-element -- already resized by the API
              <img src={photoUrl(cover, 640)} alt="" className="aspect-[2/1] w-full object-cover" />
            )}
            <div className="px-4 py-3 leading-snug">
              <p className="font-medium">
                {lead?.business_name}, {lead?.area}
              </p>
              <p className="text-muted-foreground">{preview?.content.headline}</p>
            </div>
          </div>
          <p className="p-3 leading-relaxed break-words whitespace-pre-wrap">{message}</p>
        </div>
      </figure>
    </div>
  );
}
