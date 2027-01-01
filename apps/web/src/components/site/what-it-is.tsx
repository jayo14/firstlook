import Link from "next/link";

import { LAGOS_GUIDE } from "@/lib/site";

const FACTS = [
  ["For", "Freelancers and small agencies who sell websites"],
  ["Finds", "Fourteen kinds of local business, in the area you choose"],
  ["Data from", "Overture Maps, with Google ratings through your own Serper key"],
  ["Price", "Free for now"],
];

/** A plain answer first, for people who scan and for search engines that quote. */
export function WhatItIs() {
  return (
    <section className="mx-auto grid max-w-[88rem] gap-x-20 gap-y-10 px-5 pt-16 sm:px-10 sm:pt-24 lg:grid-cols-[1.2fr_1fr]">
      <div className="flex flex-col gap-5">
        <h2 className="text-3xl leading-tight font-medium tracking-[-0.04em] sm:text-4xl">What is FirstLook?</h2>
        <p className="max-w-[52ch] text-xl leading-relaxed text-pretty">
          FirstLook is a web app for freelancers who sell websites. It lists local businesses with no working website in
          an area you choose, checks whether the listing missed one, and prepares a call script, a first message and a
          preview page for each business. You make the call and send the message yourself.
        </p>
        <p className="text-lg text-muted-foreground">
          See what it found in{" "}
          <Link href={LAGOS_GUIDE.path} className="font-medium text-primary underline underline-offset-4">
            6,407 Lagos business listings
          </Link>
          .
        </p>
      </div>
      <dl className="flex flex-col self-end text-lg">
        {FACTS.map(([term, detail]) => (
          <div key={term} className="grid grid-cols-[6.5rem_1fr] gap-4 border-t py-4">
            <dt className="text-muted-foreground">{term}</dt>
            <dd>{detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
