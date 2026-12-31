"use client";

import { PhoneFrame } from "@/components/preview/phone-frame";
import { PreviewPage } from "@/components/preview/preview-page";
import { EXAMPLES, type ExampleNiche } from "@/components/site/examples";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NICHE_LABELS } from "@/lib/labels";

const SHOWN: ExampleNiche[] = ["event_centre", "car_property", "salon_food"];

const DETAILS: Record<ExampleNiche, { text: string; parts: string[] }> = {
  event_centre: {
    text: "For halls and venues. The photo does the selling, and the button asks about a date.",
    parts: ["Capacity and what the venue has", "Photo gallery", "Address and map link"],
  },
  car_property: {
    text: "For dealers and agents. Every listing is one the owner gave you, or it is marked as a sample.",
    parts: ["Listings with your details", "Sample label on anything not real yet", "Inspection booking"],
  },
  salon_food: {
    text: "For kitchens, salons and barbers. The menu or services come first, then hours and where to go.",
    parts: ["Menu or services", "Opening hours", "Orders and bookings on WhatsApp"],
  },
};

export function Templates() {
  return (
    <Tabs defaultValue="event_centre" className="gap-8">
      <TabsList className="h-12! w-full [scrollbar-width:none] justify-start gap-1 overflow-x-auto rounded-full bg-transparent p-0 sm:w-fit">
        {SHOWN.map((niche) => (
          <TabsTrigger
            key={niche}
            value={niche}
            className="h-full flex-none rounded-full px-5 text-base shadow-none data-[state=active]:bg-foreground data-[state=active]:text-background"
          >
            {NICHE_LABELS[niche]}
          </TabsTrigger>
        ))}
      </TabsList>
      {SHOWN.map((niche) => (
        <TabsContent key={niche} value={niche} className="animate-in duration-500 fade-in">
          <div className="grid items-end gap-12 overflow-hidden rounded-[2rem] bg-card px-6 pt-12 sm:px-14 lg:grid-cols-2 lg:gap-20 lg:pt-16">
            <div className="flex min-w-0 flex-col gap-8 lg:self-center lg:pb-16">
              <p className="max-w-[24ch] text-3xl leading-[1.15] font-medium tracking-[-0.03em] text-pretty sm:text-4xl">
                {DETAILS[niche].text}
              </p>
              <ul className="flex flex-col">
                {DETAILS[niche].parts.map((part) => (
                  <li key={part} className="border-t py-3.5 text-lg">
                    {part}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex min-w-0 justify-center">
              <PhoneFrame
                width={300}
                label={`Example ${NICHE_LABELS[niche]} preview`}
                className="h-[33rem] rounded-b-none pb-0 *:rounded-b-none"
              >
                <PreviewPage embedded {...EXAMPLES[niche]} />
              </PhoneFrame>
            </div>
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
