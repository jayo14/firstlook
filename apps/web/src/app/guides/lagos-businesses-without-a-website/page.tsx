import type { Metadata } from "next";
import Link from "next/link";

import { Article, DataTable } from "@/components/site/article";
import { TRADE_LABELS } from "@/lib/labels";
import { FIND_GUIDE, LAGOS_GUIDE, pageMetadata, SCRIPT_GUIDE } from "@/lib/site";
import type { Trade } from "@/lib/types";

export const metadata: Metadata = pageMetadata(LAGOS_GUIDE);

// Counted on 1 January 2027 in release 2026-12-16.0 of Overture Maps. See docs/kinds-of-business.md.
const KINDS: [Trade, number, number][] = [
  ["real_estate", 1304, 601],
  ["schools", 1055, 640],
  ["hotels", 863, 491],
  ["event_centres", 502, 360],
  ["clinics", 461, 221],
  ["travel", 431, 192],
  ["construction", 351, 160],
  ["training", 324, 113],
  ["car_dealers", 276, 179],
  ["logistics", 238, 104],
  ["furniture", 234, 137],
  ["law_firms", 149, 55],
  ["consultants", 139, 45],
  ["solar", 85, 33],
];
// What these kinds covered on that day. The search looks for more in them now.
const COUNTED: Partial<Record<Trade, string>> = {
  clinics: "Hospitals and clinics",
  construction: "Builders and architects",
  car_dealers: "Car dealers",
  logistics: "Logistics and cargo",
  solar: "Solar, security and cooling",
};
const AREAS: [string, number, number][] = [
  ["Ikeja", 3567, 1888],
  ["Lekki", 2233, 1014],
  ["Ikorodu", 607, 426],
  ["All three", 6407, 3328],
];

const number = (value: number) => value.toLocaleString("en-GB");
const row = (name: string, total: number, without: number) => [
  name,
  number(total),
  number(without),
  `${Math.round((without / total) * 100)}%`,
];
const HEAD = ["", "Listings", "No website", "Share"];

export default function LagosGuide() {
  return (
    <Article
      page={LAGOS_GUIDE}
      heading="How many Lagos businesses have no website?"
      answer="Of 6,407 business listings we counted in Ikeja, Lekki and Ikorodu, 3,328 list no website of their own. That is 52%. Event centres, car dealers and private schools have the highest shares. The true number without a website is a little lower, because some listings leave out a website that exists."
      takeaways={[
        "52% of 6,407 listings in three parts of Lagos show no website.",
        "Ikorodu has the highest share, 70%. Lekki has the lowest, 45%.",
        "72% of event centres and 65% of car dealers list none. For accountants and consultants it is 32%.",
      ]}
      next={[FIND_GUIDE, SCRIPT_GUIDE]}
    >
      <h2>Which kinds of business list no website?</h2>
      <DataTable
        isNumbers
        caption="Ikeja, Lekki and Ikorodu together, counted on 1 January 2027"
        head={["Kind of business", ...HEAD.slice(1)]}
        rows={[...KINDS]
          .sort(([, a, b], [, c, d]) => d / c - b / a)
          .map(([trade, total, without]) => row(COUNTED[trade] ?? TRADE_LABELS[trade], total, without))}
      />
      <p>A few businesses are of two kinds, so the rows add up to slightly more than the total.</p>

      <h2>Which area has the most?</h2>
      <DataTable
        isNumbers
        caption="The same listings by area"
        head={["Area", ...HEAD.slice(1)]}
        rows={AREAS.map(([name, total, without]) => row(name, total, without))}
      />

      <h2>How did we count?</h2>
      <ul>
        <li>
          The listings come from <a href="https://docs.overturemaps.org/guides/places/">Overture Maps</a>, an open
          dataset, in its release of 16 December 2026.
        </li>
        <li>
          We took fourteen kinds of business that FirstLook searches, and only listings with a phone number, an email
          address or a social page.
        </li>
        <li>Pages on Facebook, Instagram, WhatsApp, link pages and booking sites do not count as a website.</li>
        <li>Public schools, general hospitals and other government bodies were left out by name.</li>
        <li>Each area is a rectangle on the map, so its edges do not follow the official borders.</li>
      </ul>

      <h2>What can these numbers not tell you?</h2>
      <p>
        They count what the listings say. In a separate sample of 60 Ikorodu businesses listed without a website, we
        found a working one for 5. Businesses that are missing from Overture Maps are not counted at all. So check each
        business before you call. Here is <Link href={FIND_GUIDE.path}>how to do that</Link>.
      </p>
      <p>You may quote these numbers with a link to this page.</p>
    </Article>
  );
}
