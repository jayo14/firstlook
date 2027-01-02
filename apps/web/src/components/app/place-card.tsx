"use client";

import { AtSignIcon, ExternalLinkIcon, GlobeIcon, MailIcon, PhoneIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { RatingText, readRating } from "@/components/app/google-rating";
import { Button } from "@/components/ui/button";
import { formatPhone, TRADE_LABELS } from "@/lib/labels";
import type { FoundPlace } from "@/lib/types";

const SITE_TEXT: Record<FoundPlace["site_state"], string> = {
  none: "No website",
  social: "Social page only",
  unchecked: "Checking the website",
  broken: "Website does not load",
  parked: "Parked or empty website",
  insecure: "Website is not secure",
  working: "Website works",
};

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0">
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}

export function PlaceRow({
  place,
  showTrade,
  saving,
  checking,
  onSave,
}: {
  place: FoundPlace;
  showTrade: boolean;
  saving: boolean;
  /** This one is being saved, which starts with a last look for a website. */
  checking: boolean;
  onSave: () => void;
}) {
  const problem = place.site_state !== "working" && place.site_state !== "unchecked";
  const rating = readRating(place);
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b py-4 last:border-0">
      <div className="min-w-0 flex-1 basis-72">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="font-medium">{place.name}</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[13px] font-medium ${problem ? "bg-[#f3e1d7] text-[#74300f]" : "bg-secondary"}`}
          >
            {SITE_TEXT[place.site_state]}
          </span>
          {rating && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[13px] font-medium ${rating.isStrong ? "bg-[#e6ece7] text-[#2c4a3b]" : "bg-secondary"}`}
            >
              {rating.label}
            </span>
          )}
          <span className="text-sm">
            <RatingText {...place} />
          </span>
        </div>
        <p className="truncate text-sm text-muted-foreground">
          {showTrade && `${TRADE_LABELS[place.trades[0]]}. `}
          {place.address || "No street address listed"}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {place.phone && (
            <Fact icon={<PhoneIcon />}>
              {formatPhone(place.phone)}
              {!place.is_mobile && " (landline)"}
            </Fact>
          )}
          {place.email && <Fact icon={<MailIcon />}>{place.email}</Fact>}
          {place.instagram_handle && <Fact icon={<AtSignIcon />}>{place.instagram_handle}</Fact>}
          {place.facebook_url && (
            <a href={place.facebook_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
              <Fact icon={<UsersIcon />}>Facebook page</Fact>
            </a>
          )}
          {place.website && (
            <a href={place.website} target="_blank" rel="noopener noreferrer" className="min-w-0 hover:underline">
              <Fact icon={<GlobeIcon />}>{place.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</Fact>
            </a>
          )}
        </div>
      </div>
      {place.lead_id ? (
        <Button asChild variant="ghost">
          <Link href={`/app/leads/${place.lead_id}`}>
            Open lead <ExternalLinkIcon />
          </Link>
        </Button>
      ) : problem ? (
        <Button variant="outline" disabled={saving} onClick={onSave}>
          {checking ? "Checking" : "Save lead"}
        </Button>
      ) : (
        <span className="text-sm text-muted-foreground">
          {place.site_state === "working" ? "Not a lead" : "Checking"}
        </span>
      )}
    </li>
  );
}
