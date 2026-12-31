"use client";

import { cn } from "cn";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AiRewrite } from "@/components/app/ai-rewrite";
import { AuditFields, CopyFields, DetailFields, ItemFields, LookFields } from "@/components/app/editor-fields";
import { LiveSwitch } from "@/components/app/live-switch";
import { LoadFailed } from "@/components/app/page-parts";
import { ConceptView } from "@/components/preview/concept-view";
import { PhoneFrame } from "@/components/preview/phone-frame";
import { PreviewPage } from "@/components/preview/preview-page";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { NICHE_LABELS } from "@/lib/labels";
import { toPreviewPhotos } from "@/lib/photos";
import { useLead, usePhotos, usePreview, usePreviewAction, useProfile, useSavePreview } from "@/lib/queries";
import { COPY_FIELDS, NICHES, type Lead, type Niche, type Photo, type Preview, type PreviewContent } from "@/lib/types";
import { toDraft, useDrafts } from "@/stores/drafts";

/** Blank rows are only a place to type. They are dropped before saving. */
function withoutBlanks(content: PreviewContent): PreviewContent {
  return {
    ...content,
    features: content.features.filter((feature) => feature.trim()),
    items: content.items.filter((item) => item.name.trim() || item.detail.trim() || item.price.trim()),
    audit: content.audit && { ...content.audit, tips: content.audit.tips.filter((tip) => tip.trim()) },
  };
}

export default function PreviewStep() {
  const { id } = useParams<{ id: string }>();
  const { data: lead } = useLead(id);
  const { data: photos } = usePhotos(id);
  const { data: preview, error, refetch } = usePreview(id);
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!lead || !preview || !photos) return <Skeleton className="h-[40rem] rounded-[2rem]" aria-label="Loading" />;
  return <Editor lead={lead} photos={photos} preview={preview} />;
}

function Editor({ lead, photos, preview }: { lead: Lead; photos: Photo[]; preview: Preview }) {
  const { drafts, edit, setTemplate, discard } = useDrafts();
  const [showPhone, setShowPhone] = useState(false);
  const { data: profile } = useProfile();
  const save = useSavePreview(lead.id);
  const action = usePreviewAction(lead.id);
  const draft = drafts[lead.id] ?? toDraft(preview);
  const { content } = draft;
  const unsaved = lead.id in drafts;
  const stale = unsaved && draft.version !== preview.version;
  const busy = save.isPending || action.isPending;
  const errors = Object.fromEntries(
    Object.entries(save.error instanceof ApiError ? save.error.fields : {}).map(([path, message]) => [
      path.replace(/^content\./, ""),
      message,
    ]),
  );
  const change = (next: Partial<PreviewContent>) => edit(preview, next);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  async function saveDraft() {
    const clean = withoutBlanks(content);
    // Keep the form in step with what is sent, so an error points at the right row.
    change(clean);
    await save.mutateAsync({ ...draft, content: clean });
    discard(lead.id);
  }

  async function publish() {
    if (unsaved) await saveDraft();
    await action.mutateAsync("publish");
    toast.success("Published. The link now shows this version.");
  }

  const waiting = content.unreviewed.length;
  const upToDate = preview.is_published && !preview.has_unpublished_changes && !unsaved;
  const state = unsaved
    ? "You have unsaved changes"
    : upToDate
      ? "Published"
      : preview.is_published
        ? "Saved changes are not published yet"
        : "Not published yet";
  const photosById = new Map(photos.map((photo) => [photo.id, photo]));
  const chosen = content.photo_ids.flatMap((photoId) => photosById.get(photoId) ?? []);
  const shown = withoutBlanks(content);
  const page = {
    template: draft.template_key,
    businessName: lead.business_name,
    area: lead.area,
    phone: lead.phone,
    email: lead.email,
    instagram: lead.instagram_handle,
    content: shown,
    photos: toPreviewPhotos(chosen),
  };
  const maker = {
    name: profile?.brand_name || profile?.display_name || "You",
    whatsapp_number: profile?.whatsapp_number ?? null,
    email: profile?.contact_email ?? null,
    logo_id: profile?.logo_id ?? null,
  };
  // Failures are shown by the mutations, so callers only need to stop.
  const quietly = (work: Promise<unknown>) => void work.catch(() => undefined);

  return (
    <div className="grid items-start gap-14 xl:grid-cols-[1fr_26rem] xl:gap-20">
      <div className="flex min-w-0 flex-col gap-14">
        {stale && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-card p-6">
            <p className="max-w-[44ch]">
              This preview was changed somewhere else. Your edits here cannot be saved over it.
            </p>
            <Button variant="outline" onClick={() => discard(lead.id)}>
              Load the latest version
            </Button>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <label htmlFor="template" className="text-[15px] font-medium">
            Template
          </label>
          <NativeSelect
            id="template"
            value={draft.template_key}
            onChange={(event) => setTemplate(preview, event.target.value as Niche)}
          >
            {NICHES.map((niche) => (
              <NativeSelectOption key={niche} value={niche}>
                {NICHE_LABELS[niche]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <CopyFields
          content={content}
          errors={errors}
          edit={change}
          action={
            <AiRewrite
              lead={lead}
              content={content}
              onCopy={(copy) => change({ ...copy, unreviewed: COPY_FIELDS.filter((name) => copy[name]) })}
            />
          }
        />
        <LookFields photos={photos} content={content} errors={errors} edit={change} />
        <DetailFields template={draft.template_key} content={content} errors={errors} edit={change} />
        <ItemFields template={draft.template_key} content={content} errors={errors} edit={change} />
        {preview.is_concept && <AuditFields lead={lead} content={content} errors={errors} edit={change} />}
      </div>

      <div className="flex flex-col gap-6 max-xl:order-first xl:sticky xl:top-8">
        <div className="flex flex-col gap-5 rounded-[2rem] bg-card p-6">
          <div>
            <p aria-live="polite" className="text-lg font-medium">
              {state}
            </p>
            {preview.is_published ? (
              <a
                href={preview.url}
                target="_blank"
                rel="noopener"
                className="break-all text-muted-foreground underline underline-offset-4"
              >
                {preview.url.replace(/^https?:\/\//, "")}
              </a>
            ) : (
              <p className="text-muted-foreground">Publish it to get a link you can send.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {upToDate ? (
              <Button asChild>
                <Link href={`/app/leads/${lead.id}/message`}>Write the message</Link>
              </Button>
            ) : (
              <Button disabled={busy || stale || waiting > 0} onClick={() => quietly(publish())}>
                {busy
                  ? "Working"
                  : waiting > 0
                    ? `Confirm ${waiting} AI ${waiting === 1 ? "line" : "lines"}`
                    : "Publish"}
              </Button>
            )}
            {unsaved && (
              <Button variant="outline" disabled={busy || stale} onClick={() => quietly(saveDraft())}>
                Save draft
              </Button>
            )}
          </div>
          <LiveSwitch lead={lead} preview={preview} blocked={busy || unsaved} />
        </div>
        <Button
          variant="secondary"
          className="xl:hidden"
          aria-expanded={showPhone}
          onClick={() => setShowPhone(!showPhone)}
        >
          {showPhone ? "Hide the page" : "See the page"}
        </Button>
        <PhoneFrame
          width={330}
          label="Live preview"
          className={cn("h-[38rem] self-center", !showPhone && "max-xl:hidden")}
        >
          {preview.is_concept ? (
            <ConceptView
              embedded
              {...page}
              opportunity={lead.opportunity}
              maker={maker}
              audit={shown.audit}
              showBefore={shown.show_before}
            />
          ) : (
            <PreviewPage embedded {...page} isConcept={false} />
          )}
        </PhoneFrame>
      </div>
    </div>
  );
}
