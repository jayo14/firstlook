"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { useLookForWebsite } from "@/lib/queries";
import type { Lead } from "@/lib/types";

/** Says whether this business has a website. It looks by itself the first time, before any message was sent. */
export function WebsiteCheck({ lead }: { lead: Lead }) {
  const { mutate, isPending, isError } = useLookForWebsite(lead.id);
  const asked = useRef(false);
  const isDue = !lead.site_checked_at && !lead.last_pitched_at;

  useEffect(() => {
    if (!isDue || asked.current) return;
    asked.current = true;
    mutate();
  }, [isDue, mutate]);

  const again = (
    <Button variant="outline" disabled={isPending} onClick={() => mutate()}>
      Look again
    </Button>
  );

  if (isPending)
    return (
      <p role="status" className="rounded-3xl bg-card p-5 text-muted-foreground">
        Looking for a website for {lead.business_name}. This can take half a minute.
      </p>
    );
  if (isError)
    return (
      <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-card p-5">
        <p>The website search did not finish, so check by hand or look again.</p>
        {again}
      </div>
    );
  if (!lead.found_website) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#f3e1d7] p-5 text-[#74300f]"
    >
      <p className="min-w-60 flex-1">
        <span className="block font-medium">This business seems to have a website</span>
        Open it before you write. If it is theirs and it works well, archive this lead.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <a href={lead.found_website} target="_blank" rel="noopener noreferrer">
            Open {lead.found_website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "")}
          </a>
        </Button>
        {again}
      </div>
    </div>
  );
}
