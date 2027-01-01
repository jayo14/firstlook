"use client";

import { cn } from "cn";
import { CheckIcon, StarIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

function Row({ name, area, note }: { name: string; area: string; note: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-2xl bg-card p-4">
      <p>
        <span className="block font-medium">{name}</span>
        <span className="text-sm text-muted-foreground">{area}</span>
      </p>
      <p className="rounded-full bg-[#f3e1d7] px-3 py-1 text-sm font-medium text-[#74300f]">{note}</p>
    </div>
  );
}

/** A flat colour for each step, so the panel changes with the reader. */
const STEPS: { title: string; text: string; ground: string; panel: ReactNode }[] = [
  {
    title: "Find the business",
    text: "Pick an area and a kind of business. See who has no website or a broken one, with a phone number, email or page to reach them. You can also add your own, or upload a CSV.",
    ground: "bg-[#97401f]",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        <Row name="Adunni Heights School" area="Ikeja" note="No website" />
        <Row name="Adeola Hall" area="Ikorodu" note="Social page only" />
        <Row name="Mainland Autos" area="Ikeja" note="Website does not load" />
      </div>
    ),
  },
  {
    title: "Know they need it",
    text: "FirstLook looks for a website the listing missed, through their email, likely addresses and, with a Serper key, Google. If one works, they are not a lead. Serper also shows their rating beside the top places nearby.",
    ground: "bg-[#2c4a3b]",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        <div className="rounded-3xl bg-card p-5">
          <p className="font-medium">Adunni Heights School</p>
          <ul className="mt-3 flex flex-col">
            {["Their email", "Likely addresses", "Google"].map((place) => (
              <li key={place} className="flex items-center gap-3 border-t py-3">
                <CheckIcon className="size-4 text-primary" />
                {place}
                <span className="ml-auto text-sm text-muted-foreground">No website</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-card p-4">
          <p className="inline-flex items-center gap-2 font-medium">
            <StarIcon className="size-4 fill-current text-primary" /> Google rating
          </p>
          <p className="text-sm text-muted-foreground">Read from Google Maps</p>
        </div>
      </div>
    ),
  },
  {
    title: "Make the call",
    text: "Every lead has a script that starts with their problem and one question. When they say something you did not expect, describe it, and the AI you connected writes your answer.",
    ground: "bg-[#26282d]",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        <div className="rounded-3xl bg-card p-5 leading-relaxed">
          <p className="text-sm font-medium text-primary">They said</p>
          <p className="mt-1 text-lg">His brother builds websites.</p>
        </div>
        <div className="rounded-3xl bg-card p-5 leading-relaxed">
          <p className="text-sm font-medium text-primary">Say this</p>
          <p className="mt-1 text-lg">
            That is good to hear. Has he had time to start yours? If not, can I send you the one I made to look at?
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center font-medium">
          <span className="rounded-full bg-primary px-4 py-3 text-primary-foreground">Interested</span>
          <span className="rounded-full bg-card px-4 py-3">No answer</span>
        </div>
      </div>
    ),
  },
  {
    title: "Send the preview",
    text: "They open a page with their own name on it, on their phone. Pick a template and fix the words. Anything your AI writes waits for you to confirm it is true.",
    ground: "bg-[#5a2a3e]",
    panel: (
      <div className="flex w-full flex-col gap-3 rounded-3xl bg-card p-5">
        <p className="text-sm font-medium">Headline</p>
        <p className="rounded-xl p-4 text-xl leading-snug font-medium ring-2 ring-primary ring-inset">
          See the school before you choose
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">Written by AI. Is every word true?</span>
          <span className="font-semibold text-primary">Yes, keep it</span>
        </div>
      </div>
    ),
  },
  {
    title: "Always know the next step",
    text: "The most urgent lead is at the top, with one button that says what to do. When they say yes, send a payment request as a PDF. The money goes straight to you.",
    ground: "bg-[#97401f]",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        {[
          ["Adunni Heights School", "Replied", "Send the price"],
          ["Adeola Hall", "Opened preview", "Follow up today"],
          ["Mainland Autos", "Found", "Call now"],
        ].map(([name, stage, next]) => (
          <div key={name} className="flex items-center justify-between gap-4 rounded-2xl bg-card p-4">
            <p>
              <span className="block font-medium">{name}</span>
              <span className="text-sm text-muted-foreground">{stage}</span>
            </p>
            <span className="shrink-0 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">
              {next}
            </span>
          </div>
        ))}
      </div>
    ),
  },
];

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    // The current step is the last one whose top has passed the middle of the screen.
    // Measuring all of them keeps this right after a jump, when some were never seen.
    const observer = new IntersectionObserver(
      () => {
        const middle = window.innerHeight / 2;
        const passed = items.current.filter((item) => item && item.getBoundingClientRect().top < middle);
        setActive(Math.max(passed.length - 1, 0));
      },
      { rootMargin: "0px 0px -50% 0px" },
    );
    items.current.forEach((item) => item && observer.observe(item));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="grid gap-x-20 lg:grid-cols-2">
      <div className="hidden lg:block" aria-hidden="true">
        <div
          className={cn(
            "sticky top-28 grid h-[calc(100svh-9rem)] max-h-[44rem] min-h-[34rem] place-items-center rounded-[2rem] p-12 transition-colors duration-700 ease-settle",
            STEPS[active].ground,
          )}
        >
          {STEPS.map((step, index) => (
            <div
              key={step.title}
              className={cn(
                "col-start-1 row-start-1 w-full max-w-md transition-[opacity,transform] duration-700 ease-settle",
                index === active ? "opacity-100" : "pointer-events-none translate-y-6 opacity-0",
              )}
            >
              {step.panel}
            </div>
          ))}
          <p className="absolute bottom-6 text-sm text-white/80">Example data</p>
        </div>
      </div>
      <ol className="flex flex-col gap-16 lg:gap-0">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            ref={(node) => {
              items.current[index] = node;
            }}
            className="flex flex-col justify-center gap-5 lg:min-h-[40rem]"
          >
            <span className="font-serif text-3xl text-primary italic tabular-nums">{index + 1}</span>
            <h3 className="text-4xl leading-[1.02] font-medium tracking-[-0.045em] text-balance sm:text-6xl">
              {step.title}
            </h3>
            <p className="max-w-[44ch] text-lg leading-relaxed text-pretty text-muted-foreground">{step.text}</p>
            <div className={cn("mt-2 rounded-[2rem] p-5 sm:p-8 lg:hidden", step.ground)} aria-hidden="true">
              {step.panel}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
