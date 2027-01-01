"use client";

import Image, { type StaticImageData } from "next/image";

import carPhoto from "@/assets/photos/car.webp";
import hallPhoto from "@/assets/photos/event-hall.webp";
import lawyerPhoto from "@/assets/photos/lawyer.webp";
import schoolPhoto from "@/assets/photos/school.webp";
import surveyorPhoto from "@/assets/photos/surveyor.webp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TRADE_GROUPS, WORK } from "@/lib/kinds";
import { TRADE_LABELS } from "@/lib/labels";
import type { Niche } from "@/lib/types";

/** One photo, and one type of business whose opening question is shown, for each group in the search. */
const SCENES: { photo: StaticImageData; alt: string; position: string; niche: Niche }[] = [
  { photo: schoolPhoto, alt: "Pupils in white uniforms laughing together", position: "60% 50%", niche: "school" },
  { photo: hallPhoto, alt: "A banquet hall set with round tables", position: "50% 60%", niche: "event_centre" },
  {
    photo: surveyorPhoto,
    alt: "A surveyor in a white hard hat measuring a plot of land",
    position: "50% 22%",
    niche: "contractor",
  },
  { photo: lawyerPhoto, alt: "A lawyer reading papers at her desk", position: "70% 40%", niche: "professional" },
  { photo: carPhoto, alt: "A parked silver car", position: "50% 60%", niche: "car_property" },
];

/** The same groups, kinds and questions that people get in the app. */
export function WhoPays() {
  return (
    <Tabs defaultValue="group-0" className="gap-8">
      <TabsList className="h-12! w-full [scrollbar-width:none] justify-start gap-1 overflow-x-auto rounded-full bg-transparent p-0 sm:w-fit">
        {TRADE_GROUPS.map(({ label }, index) => (
          <TabsTrigger
            key={label}
            value={`group-${index}`}
            className="h-full flex-none rounded-full px-5 text-base text-foreground/80 shadow-none data-[state=active]:bg-foreground data-[state=active]:text-background"
          >
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {TRADE_GROUPS.map(({ label, trades }, index) => {
        const { photo, alt, position, niche } = SCENES[index];
        return (
          <TabsContent
            key={label}
            value={`group-${index}`}
            // Closed tabs stay in the HTML, so every kind of business can be read by search engines.
            forceMount
            className="animate-in duration-500 fade-in data-[state=inactive]:hidden"
          >
            <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
              <div className="relative h-80 overflow-hidden rounded-[2rem] sm:h-[30rem] lg:h-[38rem]">
                <Image
                  src={photo}
                  alt={alt}
                  fill
                  placeholder="blur"
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className="object-cover"
                  style={{ objectPosition: position }}
                />
              </div>
              <div className="flex flex-col justify-between gap-12 rounded-[2rem] bg-card p-7 sm:p-11">
                <ul className="flex flex-col">
                  {trades.map(({ value, gain }) => (
                    <li key={value} className="border-b py-5 first:pt-0">
                      <span className="block text-2xl font-medium tracking-[-0.03em] sm:text-3xl">
                        {TRADE_LABELS[value]}
                      </span>
                      <span className="mt-1.5 block text-lg text-muted-foreground">{gain}</span>
                    </li>
                  ))}
                </ul>
                <div>
                  <p className="font-medium text-primary">Your script asks</p>
                  <p className="mt-2 font-serif text-2xl leading-snug text-pretty italic sm:text-[1.75rem]">
                    {WORK[niche].question}
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
