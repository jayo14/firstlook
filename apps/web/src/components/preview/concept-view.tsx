"use client";

import { cn } from "cn";
import { GlobeIcon, StarIcon } from "lucide-react";
import { useState } from "react";

import { PreviewPage, type PreviewPageProps } from "@/components/preview/preview-page";
import { LogoMark } from "@/components/site/logo";
import { logoUrl } from "@/lib/api";
import type { Audit, Maker, Opportunity, WebsiteStatus } from "@/lib/types";

/**
 * A concept as the business sees it: the page itself, a switch to what their
 * customers find today, the review comparison, and who made it.
 */
export function ConceptView({
  opportunity,
  websiteStatus,
  maker,
  audit,
  showBefore,
  ...page
}: Omit<PreviewPageProps, "isConcept"> & {
  opportunity: Opportunity;
  websiteStatus: WebsiteStatus;
  maker: Maker;
  audit: Audit | null;
  showBefore: boolean;
}) {
  const [view, setView] = useState<"before" | "after">("after");
  const isBefore = showBefore && view === "before";
  return (
    <div className="@container bg-white text-[#24211f]">
      <p className="flex items-center justify-center gap-2 bg-[#24211f] px-4 py-2 text-center text-xs font-medium text-white/90">
        <LogoMark className="size-4 shrink-0" />
        <span>Concept preview by {maker.name}. Not the official website.</span>
      </p>
      {showBefore && (
        <div className="sticky top-0 z-10 bg-white/90 px-4 py-2.5 backdrop-blur-md">
          <div role="group" aria-label="Compare" className="mx-auto flex max-w-sm rounded-full bg-[#efebe6] p-1">
            {(["before", "after"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={cn(
                  "h-10 flex-1 rounded-full text-[15px] font-medium transition-colors duration-300",
                  view === value ? "bg-white shadow-sm" : "text-[#665e56]",
                )}
              >
                {value === "before" ? "Today" : "With a website"}
              </button>
            ))}
          </div>
        </div>
      )}
      {isBefore ? (
        <Today name={page.businessName} area={page.area} today={todayOf(opportunity, websiteStatus)} audit={audit} />
      ) : (
        <PreviewPage {...page} isConcept={false} showSamples />
      )}
      {audit && <ReviewComparison audit={audit} />}
      <MakerFooter maker={maker} />
    </div>
  );
}

type TodayText = { site: string; line: string; isAboutReviews?: boolean };

const TODAY: Record<Opportunity, TodayText> = {
  no_website: { site: "No website", line: "People who search for you have no page to open." },
  broken_website: { site: "Website does not load", line: "People who open your link see an error." },
  few_reviews: {
    site: "Fewer reviews than nearby",
    line: "People compare you with the places next to you.",
    isAboutReviews: true,
  },
};

/** What visitors really see when the address opens, but not as a working website. */
function todayOf(opportunity: Opportunity, status: WebsiteStatus): TodayText {
  if (opportunity === "broken_website" && status === "parked")
    return { site: "Placeholder page", line: "People who open your link find an empty page." };
  if (opportunity === "broken_website" && status === "live")
    return { site: "Website is not secure", line: "People who open your link see a security warning." };
  return TODAY[opportunity];
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-medium tabular-nums">
      {rating.toFixed(1)} <StarIcon className="size-4 fill-[#b5813a] text-[#b5813a]" aria-hidden="true" />
      <span className="sr-only">stars</span>
    </span>
  );
}

function Today({ name, area, today, audit }: { name: string; area: string; today: TodayText; audit: Audit | null }) {
  const { site, line, isAboutReviews } = today;
  const Icon = isAboutReviews ? StarIcon : GlobeIcon;
  return (
    <div className="mx-auto flex min-h-[26rem] max-w-xl flex-col justify-center gap-7 px-5 py-12">
      <h2 className="text-3xl leading-tight font-medium tracking-[-0.035em] text-balance">{line}</h2>
      <div className="flex flex-col gap-4 rounded-3xl border border-[#e2dcd5] p-6">
        <div>
          <p className="text-xl font-medium">{name}</p>
          <p className="text-[#665e56]">{area}</p>
        </div>
        {audit && (
          <p className="flex items-center gap-2">
            <Stars rating={audit.own.rating} />
            <span className="text-[#665e56]">
              {audit.own.reviews.toLocaleString("en-GB")} {audit.own.reviews === 1 ? "review" : "reviews"} on Google
            </span>
          </p>
        )}
        <p className="flex items-center gap-2.5 rounded-2xl bg-[#f5efe9] p-4 font-medium text-[#74300f]">
          <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" /> {site}
        </p>
      </div>
    </div>
  );
}

function ReviewComparison({ audit }: { audit: Audit }) {
  const rows = [
    { label: "You", ...audit.own, own: true },
    ...audit.nearby.map((place, index) => ({ label: `Nearby ${index + 1}`, ...place, own: false })),
  ];
  const most = Math.max(...rows.map((row) => row.reviews), 1);
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(`${audit.checked_on}T12:00:00`),
  );
  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-7 px-5 pb-16 @3xl:px-10">
      <div className="flex flex-col gap-7 rounded-[1.75rem] bg-[#f5f1ec] p-6 @3xl:p-12">
        <h2 className="text-2xl leading-tight font-medium tracking-[-0.035em] @3xl:text-4xl">
          Your reviews next to the top places nearby
        </h2>
        <dl className="flex flex-col gap-4">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-4">
                <dt className={row.own ? "font-semibold" : "text-[#5c554f]"}>{row.label}</dt>
                <dd className="flex items-baseline gap-3">
                  <Stars rating={row.rating} />
                  <span className="tabular-nums">{row.reviews.toLocaleString("en-GB")} reviews</span>
                </dd>
              </div>
              <div className="h-2.5 rounded-full bg-[#e4ddd5]" aria-hidden="true">
                <div
                  className={cn("h-full min-w-1.5 rounded-full", row.own ? "bg-[#97401f]" : "bg-[#8f857b]")}
                  style={{ width: `${(row.reviews / most) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </dl>
        {audit.tips.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">What would help</h3>
            <ul className="flex flex-col">
              {audit.tips.map((tip) => (
                <li key={tip} className="border-t border-[#ddd5cc] py-3">
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-sm text-[#665e56]">Read on Google on {day}. These numbers change over time.</p>
      </div>
    </section>
  );
}

function MakerFooter({ maker }: { maker: Maker }) {
  return (
    <footer className="border-t border-[#e7e2dc] py-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-5 @2xl:flex-row @2xl:items-center @2xl:justify-between @3xl:px-10">
        <div className="flex items-center gap-4">
          {maker.logo_id && (
            // eslint-disable-next-line @next/next/no-img-element -- already resized by the API
            <img src={logoUrl(maker.logo_id)} alt="" className="max-h-12 max-w-28 object-contain" />
          )}
          <p className="max-w-[40ch] text-pretty">
            <b className="font-semibold">{maker.name}</b> made this idea for you. It is not your official website.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {maker.whatsapp_number && (
            <a
              href={`https://wa.me/${maker.whatsapp_number}`}
              rel="noopener"
              className="flex min-h-12 items-center rounded-full bg-[#24211f] px-6 font-medium text-white"
            >
              Talk on WhatsApp
            </a>
          )}
          {maker.email && (
            <a
              href={`mailto:${maker.email}`}
              className="flex min-h-12 items-center rounded-full px-6 font-medium ring-1 ring-[#a59d93] ring-inset"
            >
              Send an email
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
