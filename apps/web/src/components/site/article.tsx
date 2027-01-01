import { cn } from "cn";
import Link from "next/link";
import type { ReactNode } from "react";

import { JsonLd } from "@/components/site/json-ld";
import { FooterLinks, SiteNav } from "@/components/site/site-nav";
import { StartButton } from "@/components/site/start-button";
import { guideSchema, pageSchema, trail } from "@/lib/schema";
import type { SitePage } from "@/lib/site";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The frame of every page made of words: where you are, the answer, the details, and what to read next. */
export function Article({
  page,
  heading,
  answer,
  takeaways,
  next = [],
  children,
}: {
  page: SitePage;
  heading: string;
  /** Two or three sentences that answer the heading on their own. */
  answer: ReactNode;
  takeaways?: string[];
  next?: SitePage[];
  children: ReactNode;
}) {
  return (
    <>
      <JsonLd data={page.isGuide ? guideSchema(page) : pageSchema(page)} />
      <SiteNav />
      <main className="mx-auto max-w-3xl px-5 pt-36 pb-24 sm:px-8 sm:pt-44">
        <article>
          <header className="flex flex-col gap-6">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap gap-x-2 text-[15px] text-muted-foreground">
                {trail(page).map(({ path, name }) => (
                  <li key={path} className="flex gap-2 not-last:after:content-['/']">
                    {path === page.path ? (
                      <span aria-current="page">{name}</span>
                    ) : (
                      <Link href={path} className="underline underline-offset-4 hover:text-foreground">
                        {name}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
            <h1 className="text-[clamp(2.6rem,6.5vw,4.75rem)] leading-[0.98] font-medium tracking-[-0.05em] text-balance">
              {heading}
            </h1>
            <p className="text-xl leading-relaxed text-pretty">{answer}</p>
            <p className="text-[15px] text-muted-foreground">
              By FirstLook. Updated <time dateTime={page.updated}>{day.format(new Date(page.updated))}</time>
            </p>
          </header>
          {takeaways && (
            <section aria-labelledby="takeaways" className="mt-10 rounded-[2rem] bg-card p-7 sm:p-9">
              <h2 id="takeaways" className="text-xl font-medium tracking-[-0.02em]">
                Key takeaways
              </h2>
              <ul className="mt-3 flex flex-col text-lg">
                {takeaways.map((item) => (
                  <li key={item} className="border-t py-3.5 first:border-0">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-16 [&_h2]:text-3xl [&_h2]:leading-tight [&_h2]:font-medium [&_h2]:tracking-[-0.035em] [&_h2]:text-balance sm:[&_h2]:text-4xl [&_h3]:mt-9 [&_h3]:text-xl [&_h3]:font-medium [&_li]:pl-1 [&_ol]:mt-5 [&_ol]:flex [&_ol]:list-decimal [&_ol]:flex-col [&_ol]:gap-3 [&_ol]:pl-6 [&_ol]:text-lg [&_ol]:leading-relaxed [&_p]:mt-5 [&_p]:text-lg [&_p]:leading-relaxed [&_p]:text-pretty [&_ul]:mt-5 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-3 [&_ul]:pl-6 [&_ul]:text-lg [&_ul]:leading-relaxed">
            {children}
          </div>
        </article>
        {next.length > 0 && (
          <nav aria-labelledby="next" className="mt-20">
            <h2 id="next" className="text-xl font-medium tracking-[-0.02em]">
              Read next
            </h2>
            <ul className="mt-3">
              {next.map(({ path, name, description }) => (
                <li key={path} className="border-t py-5">
                  <Link href={path} className="text-2xl font-medium tracking-[-0.03em] hover:text-primary">
                    {name}
                  </Link>
                  <p className="mt-1 text-lg text-muted-foreground">{description}</p>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </main>
      <footer className="px-3 pb-3 sm:px-5 sm:pb-5">
        <div className="flex flex-col gap-16 rounded-[2rem] bg-foreground p-8 text-background sm:p-14">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <p className="max-w-[14ch] text-4xl leading-none font-medium tracking-[-0.045em] sm:text-6xl">
              Find out who to call in your area
            </p>
            <StartButton light>Find your first lead</StartButton>
          </div>
          <FooterLinks />
        </div>
      </footer>
    </>
  );
}

/** A table that scrolls by itself on a phone, so the page never does. */
export function DataTable({
  caption,
  head,
  rows,
  isNumbers = false,
}: {
  caption: string;
  head: string[];
  rows: ReactNode[][];
  /** Numbers are short, so the table fits a phone without scrolling. */
  isNumbers?: boolean;
}) {
  return (
    <div className="mt-7 overflow-x-auto" role="region" aria-label={caption} tabIndex={0}>
      <table
        className={cn(
          "w-full border-collapse text-left",
          isNumbers ? "text-[15px] sm:text-[17px]" : "min-w-[34rem] text-[17px]",
        )}
      >
        <caption className="pb-3 text-left text-[15px] text-muted-foreground">{caption}</caption>
        <thead>
          <tr>
            {head.map((name) => (
              <th
                key={name}
                scope="col"
                className="border-b border-foreground py-3 pr-3 align-bottom font-medium sm:pr-5"
              >
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, row) => (
            <tr key={row}>
              {cells.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row" className="border-b py-3.5 pr-3 align-top font-medium sm:pr-5">
                    {cell}
                  </th>
                ) : (
                  <td key={index} className="border-b py-3.5 pr-3 align-top tabular-nums sm:pr-5">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
