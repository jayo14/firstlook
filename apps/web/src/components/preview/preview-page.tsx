import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/newsreader";

import { cn } from "cn";
import type { CSSProperties, ReactNode } from "react";

import type { Accent, Niche, PreviewContent } from "@/lib/types";

/**
 * The page a business opens from WhatsApp. It is shared by the public route,
 * the editor and the landing page, so all three always show the same thing.
 * Empty details are left out. Nothing here is written for the business.
 * Layout follows the width of its container, so it also works in a phone frame.
 */

export type PreviewPhoto = { src: string; srcSet?: string; width: number; height: number };

export type PreviewPageProps = {
  template: Niche;
  businessName: string;
  area: string;
  phone: string | null;
  email?: string | null;
  instagram?: string | null;
  isConcept: boolean;
  content: Omit<PreviewContent, "photo_ids" | "unreviewed" | "audit" | "show_before">;
  photos: PreviewPhoto[];
  /** Set when the page is shown inside another one, which already has its own main heading. */
  embedded?: boolean;
};

const ACCENT_COLORS: Record<Accent, { solid: string; soft: string }> = {
  rust: { solid: "#8c3b1c", soft: "#f1e8e2" },
  forest: { solid: "#2c4a3b", soft: "#e6ece7" },
  ink: { solid: "#26282d", soft: "#ebebea" },
  plum: { solid: "#5a2a3e", soft: "#f0e7ea" },
};

const TEMPLATES: Record<Niche, { action: string; features: string; items: string; about: string; heading: string }> = {
  event_centre: {
    action: "Ask about a date",
    features: "What the venue has",
    items: "Packages",
    about: "About the venue",
    heading: "font-serif font-normal tracking-[-0.02em]",
  },
  car_property: {
    action: "Book an inspection",
    features: "Good to know",
    items: "Listings",
    about: "About us",
    heading: "font-sans font-semibold tracking-[-0.035em]",
  },
  salon_food: {
    action: "Order or book",
    features: "What to expect",
    items: "Menu and services",
    about: "About us",
    heading: "font-round font-bold tracking-[-0.03em]",
  },
  clinic_spa: {
    action: "Book a visit",
    features: "What to expect",
    items: "Treatments",
    about: "About us",
    heading: "font-sans font-medium tracking-[-0.035em]",
  },
  hotel_shortlet: {
    action: "Ask about a room",
    features: "What you get",
    items: "Rooms",
    about: "About the place",
    heading: "font-serif font-normal tracking-[-0.02em]",
  },
  school: {
    action: "Ask about admission",
    features: "What we offer",
    items: "Classes and programmes",
    about: "About the school",
    heading: "font-round font-bold tracking-[-0.03em]",
  },
  professional: {
    action: "Book a meeting",
    features: "How we work",
    items: "What we do",
    about: "About the firm",
    heading: "font-serif font-normal tracking-[-0.02em]",
  },
  contractor: {
    action: "Ask for a quote",
    features: "How we work",
    items: "Projects and services",
    about: "About the company",
    heading: "font-sans font-semibold tracking-[-0.035em]",
  },
  furniture: {
    action: "Ask about a piece",
    features: "Good to know",
    items: "Collection",
    about: "About us",
    heading: "font-serif font-normal tracking-[-0.02em]",
  },
  logistics: {
    action: "Ask for a quote",
    features: "Good to know",
    items: "Services",
    about: "About the company",
    heading: "font-sans font-semibold tracking-[-0.035em]",
  },
  travel: {
    action: "Plan a trip",
    features: "Good to know",
    items: "Trips and services",
    about: "About us",
    heading: "font-sans font-medium tracking-[-0.035em]",
  },
};

type Contact = { href: string; label: string; short: string };

/** The best way to reach this business, or null when none is known yet. */
function contactFor({
  phone,
  email,
  instagram,
}: Pick<PreviewPageProps, "phone" | "email" | "instagram">): Contact | null {
  if (phone) return { href: `https://wa.me/${phone}`, label: "on WhatsApp", short: "WhatsApp" };
  if (email) return { href: `mailto:${email}`, label: "by email", short: "Email us" };
  if (instagram) return { href: `https://www.instagram.com/${instagram}/`, label: "on Instagram", short: "Instagram" };
  return null;
}

function Photo({
  photo,
  alt,
  className,
  sizes,
}: {
  photo: PreviewPhoto;
  alt: string;
  className?: string;
  sizes: string;
}) {
  return (
    // The API already serves these resized, so the image optimiser would only repeat the work.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={alt}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}

function Section({
  title,
  heading,
  as: Title,
  children,
}: {
  title: string;
  heading: string;
  as: "h2" | "p";
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5">
      <Title className={cn("text-[1.7rem] leading-[1.1] @3xl:text-4xl", heading)}>{title}</Title>
      {children}
    </section>
  );
}

export function PreviewPage({
  template,
  businessName,
  area,
  phone,
  email,
  instagram,
  isConcept,
  content,
  photos,
  embedded = false,
}: PreviewPageProps) {
  const { action, features, items, about, heading } = TEMPLATES[template];
  const Headline = embedded ? "p" : "h1";
  const Title = embedded ? "p" : "h2";
  const ItemTitle = embedded ? "p" : "h3";
  const Main = embedded ? "div" : "main";
  const accent = ACCENT_COLORS[content.accent];
  const contact = contactFor({ phone, email, instagram });
  const [cover, ...gallery] = photos;
  const highlights = content.capacity ? [`Seats ${content.capacity}`, ...content.features] : content.features;
  const style = { "--solid": accent.solid, "--soft": accent.soft } as CSSProperties;

  return (
    <div className="@container bg-white text-[#24211f]" style={style}>
      {isConcept && (
        <p className="bg-[#24211f] px-4 py-2 text-center text-xs font-medium text-white/90">
          Concept preview by FirstLook
        </p>
      )}

      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 @3xl:px-10">
        <p className={cn("text-lg leading-tight", heading)}>{businessName}</p>
        {contact && (
          <a
            href={contact.href}
            rel="noopener"
            className="shrink-0 py-2 text-sm font-medium underline underline-offset-4"
          >
            {contact.short}
          </a>
        )}
      </header>

      <Main className="mx-auto flex max-w-5xl flex-col gap-14 px-5 pb-16 @3xl:gap-24 @3xl:px-10 @3xl:pb-28">
        <div className="flex flex-col gap-7 @3xl:gap-10">
          {cover && (
            <div
              className={cn(
                "aspect-[4/5] overflow-hidden rounded-[1.75rem] @3xl:aspect-[16/8]",
                template === "event_centre" && "rounded-t-[50cqw] @3xl:rounded-t-[1.75rem]",
              )}
            >
              <Photo photo={cover} alt={`${businessName} in ${area}`} sizes="(min-width: 1024px) 960px, 100vw" />
            </div>
          )}
          <div
            className={cn(
              "flex flex-col gap-5",
              !cover && "-mx-5 bg-(--soft) px-5 py-14 @3xl:mx-0 @3xl:rounded-[1.75rem] @3xl:p-16",
            )}
          >
            <Headline className={cn("max-w-[16ch] text-[2.6rem] leading-[1.02] text-balance @3xl:text-7xl", heading)}>
              {content.headline}
            </Headline>
            {content.subheadline && (
              <p className="max-w-[46ch] text-lg leading-relaxed text-pretty text-[#5c554f]">{content.subheadline}</p>
            )}
            {contact && (
              <a
                href={contact.href}
                rel="noopener"
                className="mt-1 flex min-h-13 w-full items-center justify-center rounded-full bg-(--solid) px-8 text-base font-semibold text-white @md:w-fit"
              >
                {action} {contact.label}
              </a>
            )}
          </div>
        </div>

        {highlights.length > 0 && (
          <Section title={features} heading={heading} as={Title}>
            <ul className="grid gap-x-10 @2xl:grid-cols-2">
              {highlights.map((feature) => (
                <li key={feature} className="border-t border-[#e7e2dc] py-4 text-[1.05rem]">
                  {feature}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {content.items.length > 0 && (
          <Section title={items} heading={heading} as={Title}>
            <ul className="grid gap-3 @2xl:grid-cols-2">
              {content.items.map((item, index) => (
                <li key={`${index}-${item.name}`} className="flex flex-col gap-1.5 rounded-2xl bg-(--soft) p-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <ItemTitle className="text-[1.1rem] leading-snug font-semibold">{item.name}</ItemTitle>
                    {item.price && <p className="shrink-0 font-semibold text-(--solid)">{item.price}</p>}
                  </div>
                  {item.detail && <p className="text-[#5c554f]">{item.detail}</p>}
                  {item.is_sample && <p className="text-sm font-medium text-(--solid)">Sample listing</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {gallery.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 @3xl:grid-cols-3 @3xl:gap-4">
            {gallery.map((photo, index) => (
              <div
                key={photo.src}
                className="aspect-square overflow-hidden rounded-2xl first:col-span-2 first:aspect-[3/2]"
              >
                <Photo
                  photo={photo}
                  alt={`${businessName}, photo ${index + 2}`}
                  sizes="(min-width: 1024px) 480px, 100vw"
                />
              </div>
            ))}
          </div>
        )}

        {content.about && (
          <Section title={about} heading={heading} as={Title}>
            <p className="max-w-[60ch] text-[1.05rem] leading-relaxed whitespace-pre-line text-[#4a443f]">
              {content.about}
            </p>
          </Section>
        )}

        <section className="flex flex-col gap-6 rounded-[1.75rem] bg-(--solid) p-7 text-white @3xl:flex-row @3xl:items-end @3xl:justify-between @3xl:p-12">
          <div className="flex flex-col gap-3">
            <Title className={cn("text-3xl leading-[1.08] @3xl:text-5xl", heading)}>Find us in {area}</Title>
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
                Message us
              </a>
            )}
            {content.map_url && (
              <a
                href={content.map_url}
                rel="noopener nofollow"
                className="flex min-h-12 items-center justify-center rounded-full px-6 font-semibold ring-1 ring-white/50 ring-inset"
              >
                Open the map
              </a>
            )}
          </div>
        </section>
      </Main>
    </div>
  );
}
