import { PhoneIcon, StarIcon } from "lucide-react";
import Image from "next/image";

import callPhoto from "@/assets/photos/call.webp";
import { StartButton } from "@/components/site/start-button";

/** The first screen: someone on the call, with what FirstLook put in front of them. */
export function Hero() {
  return (
    <section className="px-3 pt-32 sm:px-5 lg:pt-36">
      <div className="mx-auto grid max-w-[88rem] items-end gap-x-16 gap-y-8 px-2 pb-12 sm:px-5 lg:grid-cols-[1fr_24rem] lg:pb-14">
        <h1 className="text-[clamp(3.4rem,7.3vw,8rem)] leading-[0.9] font-medium tracking-[-0.06em]">
          Know who to call and{" "}
          <em className="font-serif font-normal tracking-[-0.045em] whitespace-nowrap text-primary">what to say</em>
        </h1>
        <div className="flex flex-col items-start gap-7 lg:pb-3">
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl">
            FirstLook finds local businesses with no working website and prepares the script, the message and a live
            preview. You make the call.
          </p>
          <StartButton>Find your first lead</StartButton>
        </div>
      </div>

      <div className="scroll-widen relative mx-auto max-w-[100rem] overflow-hidden rounded-[2rem] bg-secondary">
        <div className="relative h-[34rem] sm:h-[40rem] lg:h-[46rem]">
          <Image
            src={callPhoto}
            alt="A man at a desk on a phone call, writing notes beside an open laptop"
            fill
            priority
            placeholder="blur"
            sizes="100vw"
            className="object-cover object-[46%_30%]"
          />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-4 flex items-end sm:inset-8 lg:inset-12 lg:items-start lg:justify-end"
        >
          <div className="absolute bottom-0 left-0 hidden w-80 rounded-3xl bg-[#faf8f5] p-5 shadow-float lg:block">
            <p className="text-lg leading-tight font-medium">Adunni Heights School</p>
            <p className="mt-1 text-sm text-muted-foreground">Private school in Ikeja</p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-medium">
              <span className="rounded-full bg-[#f3e1d7] px-3 py-1 text-[#74300f]">No website</span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <StarIcon className="size-3.5 fill-current text-primary" /> 4.6 from 132 reviews
              </span>
            </div>
          </div>
          <div className="w-full rounded-3xl bg-[#faf8f5] p-5 shadow-float sm:w-[25rem] sm:p-6">
            <p className="text-sm font-medium text-primary">Say this</p>
            <p className="mt-2 text-[1.05rem] leading-relaxed text-pretty">
              I saw Adunni Heights School on Google. 132 people have reviewed it, and the rating is 4.6, but I could not
              find a website for it. Is that something you have thought about?
            </p>
            <div className="mt-4 flex gap-2 text-sm font-medium">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-primary-foreground">
                <PhoneIcon className="size-4" /> Call now
              </span>
              <span className="rounded-full bg-secondary px-4 py-2.5">Interested</span>
            </div>
          </div>
        </div>
        <p className="absolute top-5 right-6 rounded-full bg-[#faf8f5] px-3 py-1 text-sm lg:top-auto lg:right-12 lg:bottom-12">
          Example
        </p>
      </div>
    </section>
  );
}
