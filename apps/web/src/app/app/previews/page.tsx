"use client";

import Link from "next/link";
import { useState } from "react";

import { EmptyState, LoadFailed, PageTitle } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { photoUrl } from "@/lib/api";
import { copyText } from "@/lib/copy-text";
import { usePreviews } from "@/lib/queries";
import type { Accent, PreviewSummary } from "@/lib/types";

const FILTERS = { all: "All", concept: "Concepts", live: "Handed over", offline: "Not published" } as const;
type Filter = keyof typeof FILTERS;

const COVERS: Record<Accent, string> = {
  rust: "bg-[#f1e8e2] text-[#8c3b1c]",
  forest: "bg-[#e6ece7] text-[#2c4a3b]",
  ink: "bg-[#ebebea] text-[#26282d]",
  plum: "bg-[#f0e7ea] text-[#5a2a3e]",
};

function kindOf(preview: PreviewSummary): Exclude<Filter, "all"> {
  if (!preview.is_published) return "offline";
  return preview.is_concept ? "concept" : "live";
}

const STATE_TEXT: Record<Exclude<Filter, "all">, string> = {
  offline: "Not published",
  concept: "Concept",
  live: "Handed over",
};

export default function PreviewsPage() {
  const { data, error, refetch } = usePreviews();
  const [filter, setFilter] = useState<Filter>("all");
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  const shown = data?.filter((preview) => filter === "all" || kindOf(preview) === filter);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle>Previews</PageTitle>
      <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
        <TabsList className="h-12! max-w-full [scrollbar-width:none] justify-start overflow-x-auto rounded-full bg-transparent p-0">
          {Object.entries(FILTERS).map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-full flex-none rounded-full px-5 text-base shadow-none data-[state=active]:bg-foreground data-[state=active]:text-background"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {!data || !shown ? (
        <Skeleton className="h-80 rounded-[2rem]" aria-label="Loading" />
      ) : data.length === 0 ? (
        <EmptyState title="No previews yet" text="Open a lead and go to step 2 to make its first preview.">
          <Button asChild>
            <Link href="/app/leads">Choose a lead</Link>
          </Button>
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState
          title={filter === "live" ? "No finished sites yet" : "Nothing here"}
          text={
            filter === "live"
              ? "When a business pays its deposit, open its Deal tab and hand the site over."
              : "No preview matches this filter."
          }
        />
      ) : (
        <ul className="grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((preview) => (
            <li key={preview.lead_id} className="flex flex-col gap-3">
              <Link
                href={`/app/leads/${preview.lead_id}/preview`}
                aria-label={`Edit the preview for ${preview.business_name}`}
                className={`block aspect-[4/3] overflow-hidden rounded-[2rem] outline-none focus-visible:ring-2 focus-visible:ring-ring ${COVERS[preview.accent]}`}
              >
                {preview.cover_photo_id ? (
                  // eslint-disable-next-line @next/next/no-img-element -- already resized by the API
                  <img
                    src={photoUrl(preview.cover_photo_id, 640)}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-700 ease-settle hover:scale-[1.03]"
                  />
                ) : (
                  <span className="flex size-full items-end p-7 text-3xl leading-none font-medium tracking-[-0.04em] text-balance">
                    {preview.business_name}
                  </span>
                )}
              </Link>
              <div>
                <h2 className="truncate text-xl font-medium tracking-[-0.02em]">{preview.business_name}</h2>
                <p className="text-muted-foreground">
                  {STATE_TEXT[kindOf(preview)]} in {preview.area}
                  {preview.has_unpublished_changes && ", with changes to publish"}
                </p>
              </div>
              <div className="-ml-3.5 flex flex-wrap">
                <Button asChild variant="ghost" size="sm" className="h-11">
                  <Link href={`/app/leads/${preview.lead_id}/preview`}>Edit</Link>
                </Button>
                {preview.is_published && (
                  <>
                    <Button asChild variant="ghost" size="sm" className="h-11">
                      <a href={preview.url} target="_blank" rel="noopener">
                        Open
                      </a>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-11"
                      onClick={() => void copyText(preview.url, "Link copied")}
                    >
                      Copy link
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
