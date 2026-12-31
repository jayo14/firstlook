"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { CHECKS } from "@/lib/labels";

function Row({ name, area, typed, saved }: { name: string; area: string; typed: string; saved: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-2xl bg-card p-4">
      <p>
        <span className="block font-medium">{name}</span>
        <span className="text-sm text-muted-foreground">{area}</span>
      </p>
      <p className="text-sm tabular-nums sm:text-right">
        <span className="block text-muted-foreground line-through">{typed}</span>
        <span className="font-medium">{saved}</span>
      </p>
    </div>
  );
}

const STEPS: { title: string; text: string; panel: ReactNode }[] = [
  {
    title: "Add the business",
    text: "Type one in, or upload a CSV of all of them. Phone numbers are changed to the format WhatsApp needs, and duplicates are caught before they are saved.",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        <Row name="Tola's Kitchen" area="Yaba" typed="0803 000 0000" saved="2348030000000" />
        <Row name="Adeola Hall" area="Ikorodu" typed="+234 803-000-0001" saved="2348030000001" />
        <Row name="Mainland Autos" area="Ikeja" typed="0803.000.0002" saved="2348030000002" />
      </div>
    ),
  },
  {
    title: "Check the facts",
    text: "Four checks for every lead. You will not pitch a website to someone who has one, or message a number that is not on WhatsApp.",
    panel: (
      <ul className="flex w-full flex-col gap-1 rounded-3xl bg-card p-3">
        {CHECKS.map((check, index) => (
          <li key={check.key} className="flex items-center gap-4 rounded-2xl p-3.5">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-[0.5rem]",
                index < 3 ? "bg-primary text-primary-foreground" : "ring-1 ring-input ring-inset",
              )}
            >
              {index < 3 && <CheckIcon className="size-4" />}
            </span>
            <span className="font-medium">{check.label}</span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    title: "Make the preview",
    text: "Pick a template and fix the words. Your own AI key can write a first draft, and every line it writes waits for you to confirm it is true.",
    panel: (
      <div className="flex w-full flex-col gap-3 rounded-3xl bg-card p-5">
        <p className="text-sm font-medium">Headline</p>
        <p className="rounded-xl p-4 text-xl leading-snug font-medium ring-2 ring-primary ring-inset">
          Lunch in Yaba, ready when you are
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">Written by AI. Is every word true?</span>
          <span className="font-semibold text-primary">Yes, keep it</span>
        </div>
      </div>
    ),
  },
  {
    title: "Send it yourself",
    text: "WhatsApp opens with the message written and the link inside. You read it and press send. FirstLook never sends anything for you.",
    panel: (
      <div className="flex w-full flex-col gap-3">
        <div className="rounded-3xl rounded-bl-md bg-card p-5 leading-relaxed">
          I noticed Tola&apos;s Kitchen in Yaba has no working website, so I made a preview you can open on your phone.
          <span className="mt-2 block font-medium text-primary">firstlook.app/p/tolas-kitchen-yaba</span>
        </div>
        <span className="self-start rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground">
          Open WhatsApp
        </span>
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
        <div className="sticky top-28 grid h-[34rem] place-items-center rounded-[2rem] bg-secondary p-12">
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
          <p className="absolute bottom-6 text-sm text-muted-foreground">Example data</p>
        </div>
      </div>
      <ol className="flex flex-col gap-16 lg:gap-0">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            ref={(node) => {
              items.current[index] = node;
            }}
            className="flex flex-col justify-center gap-5 lg:min-h-[34rem]"
          >
            <span className="text-lg font-medium text-primary tabular-nums">{index + 1}</span>
            <h3 className="text-4xl font-medium tracking-[-0.04em] sm:text-5xl">{step.title}</h3>
            <p className="max-w-[44ch] text-lg leading-relaxed text-pretty text-muted-foreground">{step.text}</p>
            <div className="mt-2 rounded-[2rem] bg-secondary p-5 sm:p-8 lg:hidden" aria-hidden="true">
              {step.panel}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
