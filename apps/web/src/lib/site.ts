import type { Metadata } from "next";

import { siteUrl } from "@/lib/env";

/**
 * Every public page that search engines may list. The sitemap, llms.txt, page metadata,
 * footer and structured data all read this list, so they cannot disagree.
 */
export type SitePage = {
  path: string;
  /** What the tab and search results show. The brand is added at the end. */
  title: string;
  /** The short name, for links and breadcrumbs. */
  name: string;
  description: string;
  /** The last day the words on the page changed. */
  updated: string;
  isGuide?: boolean;
};

export const HOME: SitePage = {
  path: "/",
  title: "Find businesses without a website to call",
  name: "Home",
  description:
    "FirstLook finds local businesses with no working website and prepares the call script, the message and a live preview. Free for now.",
  updated: "2027-01-01",
};

export const FIND_GUIDE: SitePage = {
  path: "/guides/find-businesses-without-a-website",
  title: "How to find businesses without a website",
  name: "How to find businesses without a website",
  description:
    "Five checks that show whether a local business really has no website, which kinds can pay for one, and what each way of searching misses.",
  updated: "2027-01-01",
  isGuide: true,
};

export const SCRIPT_GUIDE: SitePage = {
  path: "/guides/web-design-cold-call-script",
  title: "Web design cold call script, with questions",
  name: "Web design cold call script",
  description:
    "A cold call script for selling websites: what to say first, when to stop talking, and the question to ask schools, clinics, hotels and more.",
  updated: "2027-01-01",
  isGuide: true,
};

export const LAGOS_GUIDE: SitePage = {
  path: "/guides/lagos-businesses-without-a-website",
  title: "Lagos businesses without a website, by kind",
  name: "Lagos businesses without a website",
  description:
    "We counted 6,407 business listings in Ikeja, Lekki and Ikorodu. See how many list no website, for 14 kinds from schools to law firms.",
  updated: "2027-01-01",
  isGuide: true,
};

export const GUIDES: SitePage = {
  path: "/guides",
  title: "Guides to finding web design clients",
  name: "Guides",
  description:
    "Guides for freelancers who sell websites: how to find local businesses without one, what to say on the call, and real numbers from Lagos.",
  updated: "2027-01-01",
};

export const ABOUT: SitePage = {
  path: "/about",
  title: "About FirstLook, a lead finder from Lagos",
  name: "About",
  description:
    "What FirstLook does and does not do, where its business data and Google ratings come from, who makes it, and how to report a problem.",
  updated: "2027-01-01",
};

export const PRIVACY: SitePage = {
  path: "/privacy",
  title: "Privacy: what FirstLook stores and sends",
  name: "Privacy",
  description:
    "What FirstLook keeps about you and your leads, which services receive data and why, the cookies it sets, and how to get your data removed.",
  updated: "2027-01-01",
};

export const TERMS: SitePage = {
  path: "/terms",
  title: "Terms: the rules for using FirstLook",
  name: "Terms",
  description:
    "The rules for using FirstLook in plain words: what you may do, who is responsible for calls and previews, costs, and what we do not promise.",
  updated: "2027-01-01",
};

export const SITE_PAGES = [HOME, GUIDES, FIND_GUIDE, SCRIPT_GUIDE, LAGOS_GUIDE, ABOUT, PRIVACY, TERMS];

export const CONTACT_EMAIL = "contact@codegallantx.tech";
export const REPOSITORY = "https://github.com/jayo14/firstlook";

export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl).toString();
}

/** One address for each page, whatever was added after the question mark. */
export function pageMetadata({ path, title, description, isGuide, updated }: SitePage): Metadata {
  const image = {
    url: "/opengraph-image.png",
    width: 1200,
    height: 630,
    alt: "FirstLook. Know who to call and what to say.",
  };
  return {
    // The layout adds the brand to every page but the first, so it is written out here for all of them.
    title: { absolute: `${title} | FirstLook` },
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: "FirstLook",
      locale: "en_NG",
      images: [image],
      ...(isGuide ? { type: "article" as const, modifiedTime: updated } : { type: "website" as const }),
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
