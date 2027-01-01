import { StarIcon } from "lucide-react";

import { formatDay } from "@/lib/labels";
import type { Lead } from "@/lib/types";

type Rated = Pick<Lead, "rating" | "reviews" | "rated_at">;

const MANY_REVIEWS = 20;
const GOOD_RATING = 4;

/** What the rating means for someone who sells websites, or null when it was not read. */
export function readRating({ rating, reviews, rated_at }: Rated): { label: string; isStrong: boolean } | null {
  if (!rated_at) return null;
  if (reviews === null) return { label: "Not found on Google Maps", isStrong: false };
  if (rating === null || reviews === 0) return { label: "No reviews yet", isStrong: false };
  if (rating < GOOD_RATING) return { label: "Low rating", isStrong: false };
  return reviews < MANY_REVIEWS
    ? { label: "Few reviews", isStrong: false }
    : { label: "Busy and well rated", isStrong: true };
}

export function RatingText({ rating, reviews }: Rated) {
  if (rating === null || !reviews) return null;
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      <StarIcon className="size-3.5 fill-current text-primary" aria-hidden />
      {rating.toFixed(1)} from {reviews.toLocaleString("en-GB")} {reviews === 1 ? "review" : "reviews"}
    </span>
  );
}

const ADVICE: Record<string, string> = {
  "Busy and well rated":
    "They have customers, so they can likely pay. Ask what those customers do after reading the reviews.",
  "Few reviews": "A website can ask each customer for a review. Offer that as part of the work.",
  "No reviews yet": "People who look them up find nothing to trust. A website can show their work and ask for reviews.",
  "Low rating": "A website will not fix poor service. Ask what customers complain about before you offer anything.",
  "Not found on Google Maps":
    "They may be listed under another name. If not, offer to set up their Google listing too.",
};

/** The lead's own Google numbers beside the places around it. */
export function GoogleRating({ lead }: { lead: Lead }) {
  const reading = readRating(lead);
  if (!reading || !lead.rated_at) return null;
  return (
    <section aria-label="On Google" className="flex flex-col gap-4 rounded-3xl bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-lg font-medium tracking-[-0.02em]">{reading.label}</h2>
        <span className="text-sm text-muted-foreground">Google Maps, {formatDay(lead.rated_at)}</span>
      </div>
      <p className="text-pretty">{ADVICE[reading.label]}</p>
      {lead.rating !== null && (
        <ul className="flex flex-col">
          {[{ name: lead.business_name, rating: lead.rating, reviews: lead.reviews ?? 0 }, ...lead.nearby].map(
            (place, index) => (
              <li
                key={`${index}-${place.name}`}
                className={`flex flex-wrap justify-between gap-x-6 gap-y-1 border-t py-3 ${index === 0 ? "font-medium" : "text-muted-foreground"}`}
              >
                <span>{place.name}</span>
                <RatingText rating={place.rating} reviews={place.reviews} rated_at={lead.rated_at} />
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
