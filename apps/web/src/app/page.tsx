import { ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import stallPhoto from "@/assets/photos/market-stall.webp";
import sellerPhoto from "@/assets/photos/onion-seller.webp";
import { PhoneFrame } from "@/components/preview/phone-frame";
import { PreviewPage } from "@/components/preview/preview-page";
import { EXAMPLES } from "@/components/site/examples";
import { Faq } from "@/components/site/faq";
import { HowItWorks } from "@/components/site/how-it-works";
import { Logo } from "@/components/site/logo";
import { Templates } from "@/components/site/templates";
import { Button } from "@/components/ui/button";

const WORRY =
  "You message a business. You describe a website they cannot picture. Then you wait for a reply that does not come.";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#templates", label: "Templates" },
  { href: "#price", label: "Price" },
];

function StartButton({ children, light = false }: { children: string; light?: boolean }) {
  return (
    <Button
      asChild
      size="lg"
      variant={light ? "secondary" : "default"}
      className="group h-14 pr-2 pl-7 has-[>svg]:pr-2"
    >
      <Link href="/sign-in">
        {children}
        <span
          className={`ml-2 flex size-10 items-center justify-center rounded-full transition-transform duration-500 ease-settle group-hover:rotate-45 ${light ? "bg-primary text-primary-foreground" : "bg-primary-foreground/15"}`}
        >
          <ArrowUpRightIcon />
        </span>
      </Link>
    </Button>
  );
}

export default function LandingPage() {
  return (
    <>
      <header className="fixed inset-x-0 top-4 z-40 px-4">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-8 rounded-full bg-[#faf8f5]/70 pr-2 pl-5 ring-1 ring-black/5 backdrop-blur-xl backdrop-saturate-150">
          <Link href="/" aria-label="FirstLook home" className="flex items-center">
            <Logo />
          </Link>
          <nav aria-label="Main" className="mr-auto hidden gap-7 text-[15px] md:flex">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} className="py-3 transition-colors hover:text-primary">
                {link.label}
              </a>
            ))}
          </nav>
          <Button
            asChild
            variant="ghost"
            className="mr-0 ml-auto h-12 bg-foreground px-6 text-background hover:bg-foreground/85 hover:text-background md:ml-0"
          >
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
      </header>

      <main className="overflow-x-clip">
        <section className="mx-auto grid max-w-[88rem] items-center gap-x-28 gap-y-14 px-5 pt-32 pb-28 sm:px-10 lg:grid-cols-[1fr_minmax(0,34rem)] lg:pt-28">
          <div className="flex flex-col gap-8">
            <h1 className="text-[clamp(3.25rem,6.6vw,6.75rem)] leading-[0.93] font-medium tracking-[-0.055em] text-balance">
              Pitch with the website already made
            </h1>
            <p className="max-w-[42ch] text-xl leading-relaxed text-pretty text-muted-foreground">
              FirstLook finds local businesses with no working website, and prepares the call script, the message and a
              live preview. You make the call and press send.
            </p>
            <div>
              <StartButton>Find your first lead</StartButton>
            </div>
          </div>
          <div className="relative">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem] lg:h-[calc(100svh-9rem)] lg:max-h-[52rem] lg:min-h-[38rem] lg:w-full">
              <Image
                src={stallPhoto}
                alt="A smiling trader in a pink headwrap at her market stall"
                fill
                priority
                placeholder="blur"
                sizes="(min-width: 1024px) 34rem, 100vw"
                className="object-cover object-[60%_20%]"
              />
            </div>
            <PhoneFrame
              width={236}
              label="Example preview for a kitchen"
              className="absolute -bottom-14 left-4 h-[29rem] origin-bottom-left max-sm:scale-[0.6] sm:-bottom-10 lg:-left-28"
            >
              <PreviewPage embedded {...EXAMPLES.salon_food} />
            </PhoneFrame>
            <div className="absolute right-4 bottom-4 max-w-40 rounded-3xl rounded-br-lg bg-[#faf8f5]/75 p-4 text-sm leading-snug ring-1 ring-white/40 backdrop-blur-xl sm:right-6 sm:bottom-6 sm:max-w-60 sm:text-[15px]">
              I made a preview for Tola&apos;s Kitchen. Can you open it on your phone?
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-28 sm:px-10 sm:py-44">
          <p className="scroll-darken text-[clamp(2.1rem,5vw,4.5rem)] leading-[1.06] font-medium tracking-[-0.045em]">
            {WORRY.split(" ").map((word, index) => (
              <span key={index} className="mr-[0.24em] inline-block">
                {word}
              </span>
            ))}
          </p>
        </section>

        <section id="how" className="mx-auto max-w-[88rem] scroll-mt-20 px-5 py-20 sm:px-10">
          <h2 className="sr-only">How it works</h2>
          <HowItWorks />
        </section>

        <section
          id="templates"
          className="mx-auto flex max-w-[88rem] scroll-mt-16 flex-col gap-10 px-5 py-24 sm:px-10 sm:py-36"
        >
          <h2 className="max-w-[16ch] text-[clamp(2.75rem,5.6vw,5.25rem)] leading-[0.98] font-medium tracking-[-0.05em] text-balance">
            Templates made for a phone
          </h2>
          <p className="max-w-[46ch] text-lg leading-relaxed text-pretty text-muted-foreground">
            Three of the eleven are here. Schools, clinics, hotels, law firms, builders and travel agencies have their
            own too.
          </p>
          <Templates />
        </section>

        <section id="price" className="mx-auto max-w-[88rem] scroll-mt-16 px-5 py-24 sm:px-10">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col justify-between gap-20 rounded-[2rem] bg-foreground p-8 text-background sm:p-12">
              <div className="flex flex-col gap-4">
                <h2 className="text-[clamp(3rem,6vw,5.5rem)] leading-[0.95] font-medium tracking-[-0.05em]">
                  Free for now
                </h2>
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
                Someone near you needs this
              </p>
              <div>
                <StartButton light>Find your first lead</StartButton>
              </div>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden lg:aspect-auto lg:min-h-[36rem]">
              <Image
                src={sellerPhoto}
                alt="A smiling onion seller serving a customer at a market"
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="scroll-drift scale-110 object-cover object-[50%_18%]"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 px-8 pt-8 text-[15px] text-background/70 sm:px-14">
            <p>FirstLook, made in Lagos</p>
            <nav aria-label="Footer" className="flex gap-6">
              {LINKS.map((link) => (
                <a key={link.href} href={link.href} className="py-2 transition-colors hover:text-background">
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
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
