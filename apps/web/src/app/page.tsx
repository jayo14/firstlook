import Image from "next/image";
import type { Metadata } from "next";
import { Fragment } from "react";

import laughingPhoto from "@/assets/photos/laughing.webp";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import { Faq } from "@/components/site/faq";
import { Hero } from "@/components/site/hero";
import { HowItWorks } from "@/components/site/how-it-works";
import { JsonLd } from "@/components/site/json-ld";
import { PreviewRow } from "@/components/site/preview-row";
import { QUESTIONS } from "@/components/site/questions";
import { FooterLinks, SiteNav } from "@/components/site/site-nav";
import { StartButton } from "@/components/site/start-button";
import { WhatItIs } from "@/components/site/what-it-is";
import { WhoPays } from "@/components/site/who-pays";
import { WorksWith } from "@/components/site/works-with";
import { homeSchema } from "@/lib/schema";
import { HOME, pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata(HOME);

const WORRY =
  "You look for clients all day. One already has a website. One cannot pay. And when the right one picks up, you do not know what to say.";

const HEADING =
  "max-w-[14ch] text-[clamp(2.9rem,6.2vw,6rem)] leading-[0.95] font-medium tracking-[-0.055em] text-balance";
const SERIF = "font-serif font-normal tracking-[-0.04em] text-primary";

export default function LandingPage() {
  return (
    <>
      <JsonLd data={homeSchema(QUESTIONS)} />
      <SiteNav />

      <main className="overflow-x-clip">
        <Hero />
        <WorksWith />
        <WhatItIs />

        <section className="mx-auto max-w-6xl px-5 py-28 sm:px-10 sm:py-44">
          <p className="scroll-darken text-[clamp(2.1rem,5vw,4.5rem)] leading-[1.06] font-medium tracking-[-0.045em]">
            {WORRY.split(" ").map((word, index) => (
              <Fragment key={index}>
                <span>{word}</span>{" "}
              </Fragment>
            ))}
          </p>
        </section>

        <section id="how" className="mx-auto max-w-[88rem] scroll-mt-20 px-5 py-20 sm:px-10">
          <h2 className="sr-only">How does FirstLook work?</h2>
          <HowItWorks />
        </section>

        <section
          id="who"
          className="mx-auto flex max-w-[88rem] scroll-mt-16 flex-col gap-10 px-5 py-24 sm:px-10 sm:py-36"
        >
          <div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-[1fr_24rem]">
            <h2 className={HEADING}>
              Businesses that can <em className={SERIF}>pay you</em>
            </h2>
            <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
              FirstLook searches fourteen kinds. One customer is worth a lot to each of them, and a website would take
              work off their hands.
            </p>
          </div>
          <WhoPays />
        </section>

        <section id="previews" className="mx-auto max-w-[88rem] scroll-mt-16 px-5 py-24 sm:px-10 sm:py-32">
          <div className="grid items-end gap-x-16 gap-y-6 pb-16 lg:grid-cols-[1fr_24rem]">
            <h2 className={HEADING}>
              They see it before they <em className={SERIF}>decide</em>
            </h2>
            <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
              Three of the eleven templates, with invented businesses. Scroll inside a phone to see the whole page.
            </p>
          </div>
          <PreviewRow />
        </section>

        <section id="price" className="mx-auto max-w-[88rem] scroll-mt-16 px-5 py-24 sm:px-10">
          <h2 className="sr-only">How much does FirstLook cost?</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col justify-between gap-20 rounded-[2rem] bg-foreground p-8 text-background sm:p-12">
              <div className="flex flex-col gap-4">
                <h3 className="text-[clamp(3rem,6vw,5.5rem)] leading-[0.95] font-medium tracking-[-0.05em]">
                  Free for now
                </h3>
                <p className="max-w-[38ch] text-lg leading-relaxed text-background/70">
                  Every feature on this page works today and costs nothing while we get started.
                </p>
              </div>
              <div>
                <StartButton light>Start with one lead</StartButton>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-20 rounded-[2rem] bg-secondary p-8 sm:p-12">
              <div className="flex flex-col gap-4">
                <h3 className="text-[clamp(3rem,6vw,5.5rem)] leading-[0.95] font-medium tracking-[-0.05em]">
                  ₦35,000 once
                </h3>
                <p className="max-w-[38ch] text-lg leading-relaxed text-muted-foreground">
                  The planned licence for the first 20 buyers, then ₦50,000. You pay one time, with no monthly bill.
                </p>
              </div>
              <p className="text-lg font-medium">Not on sale yet</p>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-[88rem] gap-12 px-5 py-24 sm:px-10 sm:py-36 lg:grid-cols-[1fr_1.6fr]">
          <h2 className="text-[clamp(2.75rem,5vw,4.75rem)] leading-[0.98] font-medium tracking-[-0.05em]">
            Fair questions
          </h2>
          <Faq />
        </section>
      </main>

      <footer className="px-3 pb-3 sm:px-5 sm:pb-5">
        <div className="scroll-widen relative overflow-hidden rounded-[2rem] bg-foreground text-background">
          <div className="grid lg:grid-cols-2">
            <div className="flex flex-col justify-between gap-16 p-8 sm:p-14">
              <p className="max-w-[12ch] text-[clamp(2.75rem,5.4vw,5.25rem)] leading-[0.97] font-medium tracking-[-0.05em]">
                Make the first call <em className="font-serif font-normal">today</em>
              </p>
              <div>
                <StartButton light>Find your first lead</StartButton>
              </div>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden lg:aspect-auto lg:min-h-[36rem]">
              <Image
                src={laughingPhoto}
                alt="A woman laughing on a phone call with a laptop in her hand"
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="scroll-drift scale-110 object-cover object-[62%_30%]"
              />
            </div>
          </div>
          <FooterLinks className="px-8 pt-10 sm:px-14" />
          <p
            aria-hidden="true"
            className="-mb-[0.16em] px-6 pt-6 text-center text-[21.5vw] leading-[0.95] font-semibold tracking-[-0.07em] text-[#3a332e] select-none"
          >
            FirstLook
          </p>
        </div>
      </footer>
    </>
  );
}
