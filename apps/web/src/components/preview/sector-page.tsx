import { cn } from "cn";
import type { CSSProperties, ReactNode } from "react";

import { ACCENT_COLORS, contactFor, Photo, type PreviewPageProps } from "@/components/preview/parts";
import { formatPhone } from "@/lib/labels";
import { actionLabel, SECTOR_PAGES, type SectionName } from "@/lib/sectors";
import type { Sector } from "@/lib/types";

/**
 * A page made for one sector. Its opening, the order of its sections and their names come from `lib/sectors.ts`.
 * A section without details is left out, so nothing is said that nobody typed in.
 */
export function SectorPage({
  sector,
  businessName,
  area,
  phone,
  email,
  instagram,
  content,
  photos,
  embedded = false,
  showSamples = false,
}: PreviewPageProps & { sector: Sector }) {
  const { hero, heading, order, titles } = SECTOR_PAGES[sector];
  const { certifications = [], team = [], coverage = [], testimonials = [] } = content;
  const services = (content.services ?? []).filter((service) => showSamples || !service.is_sample);
  const hasSamples = services.some((service) => service.is_sample);
  const features = content.capacity ? [`Seats ${content.capacity}`, ...content.features] : content.features;
  const [cover, ...gallery] = photos;
  const Headline = embedded ? "p" : "h1";
  const Title = embedded ? "p" : "h2";
  const ItemTitle = embedded ? "p" : "h3";
  const Main = embedded ? "div" : "main";
  const accent = ACCENT_COLORS[content.accent];
  const contact = contactFor({
    phone,
    email,
    instagram,
    message: content.whatsapp_message?.trim() || `Hello ${businessName}.`,
  });
  const action = actionLabel(sector, content.action ?? null);
  const map =
    content.map_url ??
    (content.address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${businessName}, ${content.address}`)}`
      : null);

  const section = (name: SectionName, title: string, children: ReactNode) => (
    <section key={name} className="grid gap-6 border-t border-[#e2dcd5] pt-7 @3xl:grid-cols-[1fr_2fr] @3xl:gap-12">
      <Title className={cn("text-[1.7rem] leading-[1.08] text-balance @3xl:text-[2.1rem]", heading)}>{title}</Title>
      <div className="min-w-0">{children}</div>
    </section>
  );

  const sections: Record<SectionName, ReactNode> = {
    services:
      services.length > 0 &&
      section(
        "services",
        titles.services,
        <>
          <ul className="flex flex-col">
            {services.map((service, index) => (
              <li
                key={`${index}-${service.name}`}
                className="flex items-baseline justify-between gap-5 border-b border-[#ebe6e0] py-4 first:pt-0 last:border-0"
              >
                <div>
                  <ItemTitle className="text-xl leading-snug font-medium tracking-[-0.02em]">{service.name}</ItemTitle>
                  {service.detail && <p className="mt-1 text-[#5c554f]">{service.detail}</p>}
                </div>
                {service.is_sample && <p className="shrink-0 text-sm text-[#665e56]">Example</p>}
              </li>
            ))}
          </ul>
          {hasSamples && (
            <p className="mt-3 rounded-2xl bg-(--soft) p-4 text-[15px] text-[#4a443f]">
              The lines marked as examples show how this list could look. {businessName} has not confirmed them.
            </p>
          )}
        </>,
      ),
    items:
      content.items.length > 0 &&
      section(
        "items",
        titles.items,
        <ul className="grid gap-3 @2xl:grid-cols-2">
          {content.items.map((item, index) => (
            <li key={`${index}-${item.name}`} className="flex flex-col gap-1.5 rounded-2xl bg-(--soft) p-5">
              <ItemTitle className="text-[1.1rem] leading-snug font-semibold">{item.name}</ItemTitle>
              {item.detail && <p className="text-[#5c554f]">{item.detail}</p>}
              {item.price && <p className="font-semibold text-(--solid)">{item.price}</p>}
              {item.is_sample && <p className="text-sm font-medium text-(--solid)">Sample listing</p>}
            </li>
          ))}
        </ul>,
      ),
    gallery: gallery.length > 0 && (
      <div key="gallery" className="grid grid-cols-2 gap-2.5 @3xl:grid-cols-3 @3xl:gap-4">
        {gallery.map((photo, index) => (
          <div
            key={photo.src}
            className={cn(
              "aspect-square overflow-hidden rounded-2xl",
              // One wide photo first when the others would leave a gap beside them.
              gallery.length % 2 === 1 && "first:col-span-2 first:aspect-[3/2]",
            )}
          >
            <Photo photo={photo} alt={`${businessName}, photo ${index + 2}`} sizes="(min-width: 768px) 420px, 100vw" />
          </div>
        ))}
      </div>
    ),
    features:
      features.length > 0 &&
      section(
        "features",
        "Good to know",
        <ul className="grid gap-x-10 @2xl:grid-cols-2">
          {features.map((feature) => (
            <li key={feature} className="border-b border-[#ebe6e0] py-3.5 text-[1.05rem]">
              {feature}
            </li>
          ))}
        </ul>,
      ),
    certifications:
      certifications.length > 0 &&
      section(
        "certifications",
        titles.certifications,
        <ul className="flex flex-col">
          {certifications.map(({ name, number }) => (
            <li
              key={`${name}-${number}`}
              className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-[#ebe6e0] py-4 first:pt-0 last:border-0"
            >
              <span className="text-[1.05rem] font-medium">{name}</span>
              {number && <span className="text-[#5c554f] tabular-nums">{number}</span>}
            </li>
          ))}
        </ul>,
      ),
    team:
      team.length > 0 &&
      section(
        "team",
        titles.team,
        <ul className="grid gap-x-8 gap-y-6 @md:grid-cols-2">
          {team.map(({ name, role }) => (
            <li key={`${name}-${role}`}>
              <ItemTitle className={cn("text-2xl leading-tight", heading)}>{name}</ItemTitle>
              {role && <p className="mt-1 text-[#5c554f]">{role}</p>}
            </li>
          ))}
        </ul>,
      ),
    coverage:
      coverage.length > 0 &&
      section(
        "coverage",
        titles.coverage,
        <ul className={cn("flex flex-wrap gap-x-5 gap-y-1 text-[1.7rem] leading-tight @3xl:text-[2.1rem]", heading)}>
          {coverage.map((place) => (
            <li key={place} className="text-(--solid)">
              {place}
            </li>
          ))}
        </ul>,
      ),
    testimonials:
      testimonials.length > 0 &&
      section(
        "testimonials",
        "What customers say",
        <div className="flex flex-col gap-8">
          {testimonials.map(({ quote, author, source }) => (
            <figure key={`${author}-${quote}`}>
              <blockquote className="max-w-[46ch] text-xl leading-relaxed text-pretty whitespace-pre-line">
                “{quote}”
              </blockquote>
              <figcaption className="mt-3 text-[#5c554f]">
                <b className="font-semibold text-[#24211f]">{author}</b>, {source}
              </figcaption>
            </figure>
          ))}
        </div>,
      ),
    about:
      content.about &&
      section(
        "about",
        titles.about,
        <p className="max-w-[58ch] text-[1.1rem] leading-relaxed whitespace-pre-line text-[#4a443f]">
          {content.about}
        </p>,
      ),
  };

  // On a photo or a dark ground the words are white.
  const isDark = hero === "wide" && !cover;
  const isCentred = hero === "arch";
  const words = (
    <div className={cn("flex flex-col gap-5", isCentred && "@md:items-center @md:text-center")}>
      <Headline
        className={cn(
          "max-w-[14ch] text-[clamp(2.6rem,12cqw,3.4rem)] leading-[1] text-balance break-words @3xl:text-[4.6rem]",
          heading,
        )}
      >
        {content.headline}
      </Headline>
      {content.subheadline && (
        <p
          className={cn(
            "max-w-[38ch] text-lg leading-relaxed text-pretty",
            isDark ? "text-white/85" : "text-[#5c554f]",
          )}
        >
          {content.subheadline}
        </p>
      )}
      {contact && (
        <a
          href={contact.href}
          rel="noopener"
          className={cn(
            "mt-1 flex min-h-13 w-full items-center justify-center rounded-full px-7 text-base font-semibold @md:w-fit",
            isDark ? "bg-white text-[#24211f]" : "bg-(--solid) text-white",
          )}
        >
          {action} {contact.label}
        </a>
      )}
    </div>
  );
  const picture = (className: string) =>
    cover && (
      <div className={cn("overflow-hidden", className)}>
        <Photo
          photo={cover}
          alt={`${businessName} in ${area}`}
          sizes={hero === "wide" ? "100vw" : "(min-width: 1024px) 1024px, 100vw"}
          // People stand in the upper part of a tall photo, and a wide crop would cut off their heads.
          className={cover.height > cover.width ? "object-[50%_12%]" : undefined}
          isFirst
        />
      </div>
    );

  const opening = {
    // The work itself, from edge to edge.
    wide: (
      <div className={cn(isDark && "bg-(--solid) text-white")}>
        {picture("aspect-[5/4] w-full @3xl:aspect-[21/9]")}
        <div className={cn("mx-auto max-w-5xl px-5 @3xl:px-10", cover ? "pt-8" : "pt-24 pb-12 @3xl:pt-40 @3xl:pb-16")}>
          {words}
        </div>
      </div>
    ),
    // A doorway.
    arch: (
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-5 pt-2 @3xl:px-10">
        {picture("aspect-[4/5] rounded-t-[50cqw] rounded-b-3xl @3xl:mx-auto @3xl:w-[30rem]")}
        {cover ? words : <div className="rounded-t-[50cqw] rounded-b-3xl bg-(--soft) px-6 pt-40 pb-12">{words}</div>}
      </div>
    ),
    // Words first, as on a letterhead.
    letter: (
      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-5 pt-10 @3xl:px-10 @3xl:pt-20">
        {words}
        {picture("aspect-[4/3] rounded-3xl @3xl:aspect-[2/1]")}
      </div>
    ),
    // One card, beside the words when there is room.
    card: (
      <div className="mx-auto grid max-w-5xl items-center gap-8 px-5 pt-2 @3xl:grid-cols-2 @3xl:gap-14 @3xl:px-10">
        {picture("aspect-square rounded-3xl @3xl:order-last @3xl:aspect-[4/5]")}
        {cover ? words : <div className="rounded-3xl bg-(--soft) px-6 py-14 @3xl:col-span-2 @3xl:p-16">{words}</div>}
      </div>
    ),
  }[hero];

  const facts = [
    { label: "Where", value: content.address || area },
    { label: "Open", value: content.hours },
    { label: "Phone", value: phone && formatPhone(phone), href: `tel:+${phone}` },
  ].filter((fact) => fact.value);

  return (
    <div
      data-sector={sector}
      className="@container relative bg-white text-[#24211f]"
      style={{ "--solid": accent.solid, "--soft": accent.soft } as CSSProperties}
    >
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-5 px-5 py-4 @3xl:px-10">
        <p className={cn("min-w-0 text-lg leading-tight break-words", heading)}>{businessName}</p>
        {phone && (
          <a
            href={`tel:+${phone}`}
            className="flex min-h-11 shrink-0 items-center text-[15px] font-medium underline underline-offset-4"
          >
            Call
          </a>
        )}
      </header>

      <Main>
        {opening}
        <div className="mx-auto flex max-w-5xl flex-col gap-14 px-5 pt-10 pb-16 @3xl:gap-20 @3xl:px-10 @3xl:pt-14 @3xl:pb-24">
          <dl className="grid gap-x-10 gap-y-3 @2xl:auto-cols-fr @2xl:grid-flow-col">
            {facts.map(({ label, value, href }) => (
              <div key={label} className="flex gap-5 @2xl:flex-col @2xl:gap-1">
                <dt className="w-14 shrink-0 text-[#665e56]">{label}</dt>
                <dd className="min-w-0 font-medium break-words">{href ? <a href={href}>{value}</a> : value}</dd>
              </div>
            ))}
          </dl>

          {order.map((name) => sections[name])}

          <section className="flex flex-col gap-7 rounded-3xl bg-(--solid) p-7 text-white @3xl:flex-row @3xl:items-end @3xl:justify-between @3xl:p-12">
            <div className="flex flex-col gap-3">
              <Title className={cn("text-3xl leading-[1.05] text-balance @3xl:text-5xl", heading)}>
                Find us in {area}
              </Title>
              {content.address && <p className="text-white/85">{content.address}</p>}
              {content.hours && <p className="text-white/85">{content.hours}</p>}
            </div>
            <div className="flex shrink-0 flex-col gap-2.5 @md:flex-row">
              {contact && (
                <a
                  href={contact.href}
                  rel="noopener"
                  className="flex min-h-12 items-center justify-center rounded-full bg-white px-6 font-semibold text-[#24211f]"
                >
                  {action}
                </a>
              )}
              {map && (
                <a
                  href={map}
                  rel="noopener nofollow"
                  className="flex min-h-12 items-center justify-center rounded-full px-6 font-semibold ring-1 ring-white/50 ring-inset"
                >
                  Open the map
                </a>
              )}
            </div>
          </section>
        </div>
      </Main>
    </div>
  );
}
