import type { CSSProperties } from "react";

import { PhoneFrame } from "@/components/preview/phone-frame";
import { PreviewPage } from "@/components/preview/preview-page";
import { EXAMPLES, type ExampleNiche } from "@/components/site/examples";
import { NICHE_LABELS } from "@/lib/labels";

// Each phone rises by a different amount, so the row settles into line as it is scrolled.
const SHOWN: { niche: ExampleNiche; rise: string }[] = [
  { niche: "school", rise: "3rem" },
  { niche: "event_centre", rise: "8rem" },
  { niche: "car_property", rise: "13rem" },
];

export function PreviewRow() {
  return (
    <ul className="-mx-5 flex snap-x snap-mandatory [scrollbar-width:none] gap-6 overflow-x-auto px-5 pt-2 pb-16 sm:-mx-10 sm:px-10 lg:mx-0 lg:justify-between lg:overflow-visible lg:px-0">
      {SHOWN.map(({ niche, rise }) => (
        <li
          key={niche}
          // Invented businesses, so search results should not quote them.
          data-nosnippet=""
          className="scroll-rise flex shrink-0 snap-center flex-col items-center gap-5"
          style={{ "--rise": rise } as CSSProperties}
        >
          <PhoneFrame width={300} label={`Example ${NICHE_LABELS[niche]} preview`} className="h-[38rem]">
            <PreviewPage embedded {...EXAMPLES[niche]} />
          </PhoneFrame>
          <p className="text-lg">{NICHE_LABELS[niche]}</p>
        </li>
      ))}
    </ul>
  );
}
