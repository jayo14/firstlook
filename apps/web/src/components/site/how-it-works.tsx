"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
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

const STEPS: { title: string; text: string; panel: ReactNode }[] = [
  {
    title: "Find the business",
    text: "Pick an area, then one kind of business or all fourteen. Each can pay for a website and would save work with one. See who has none, or a broken one, with the phone number, email or page to reach them. You can also add your own, or upload a CSV.",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        <Row name="Tola's Kitchen" area="Yaba" note="No website" />
        <Row name="Adeola Hall" area="Ikorodu" note="Social page only" />
        <Row name="Mainland Autos" area="Ikeja" note="Website does not load" />
      </div>
    ),
  },
  {
    title: "Know they need it",
    text: "Before you save a business you found here, FirstLook looks for a website the listing missed. It tries their email, likely addresses, and Google if you connect Serper. If one works, they are not a lead. With Serper you also see their Google rating beside the top places nearby.",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        <div className="rounded-3xl bg-card p-5">
          <p className="font-medium">Adeola Hall</p>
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
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-2xl bg-card p-4">
          <p>
            <span className="block font-medium">Harbour Suites</span>
            <span className="text-sm text-muted-foreground">Website works</span>
          </p>
          <p className="text-sm text-muted-foreground">Not a lead</p>
        </div>
      </div>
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
    title: "Make the call",
    text: "Every lead has a script to call with and a first message to send. Both start with their problem and one question, not with you. When they say something you did not expect, describe it, and the AI you connected writes your answer.",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        <div className="rounded-3xl bg-card p-5 leading-relaxed">
          <p className="text-sm font-medium text-primary">Say this</p>
          <p className="mt-2 text-lg">
            I came across Tola&apos;s Kitchen while looking at businesses in Yaba, and I could not find a website for
            it. Is that something you have thought about?
          </p>
          <p className="mt-3 text-sm text-muted-foreground">Then stop talking. Let them answer.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center font-medium">
          <span className="rounded-full bg-primary px-4 py-3 text-primary-foreground">Interested</span>
          <span className="rounded-full bg-card px-4 py-3">No answer</span>
        </div>
      </div>
    ),
  },
  {
    title: "Follow up and get paid",
    text: "See when they open the preview. Reminders tell you who to call or message again, and stop when they reply. When they say yes, send a payment request as a PDF. The money goes straight to you.",
    panel: (
      <div className="flex w-full flex-col gap-2.5">
        <Row name="Tola's Kitchen" area="Opened the preview" note="Follow up today" />
        <div className="rounded-3xl bg-card p-5">
          <p className="font-medium">Payment request</p>
          <dl className="mt-3 flex flex-col">
            {[
              ["One-page website", "₦150,000"],
              ["Deposit to start", "₦75,000"],
            ].map(([label, amount]) => (
              <div key={label} className="flex justify-between gap-4 border-t py-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium tabular-nums">{amount}</dd>
              </div>
            ))}
          </dl>
        </div>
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
