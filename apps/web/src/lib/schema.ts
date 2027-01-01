import type { Question } from "@/components/site/questions";
import { absoluteUrl, CONTACT_EMAIL, GUIDES, HOME, REPOSITORY, type SitePage } from "@/lib/site";

/** Structured data. Everything here repeats what a visitor can read on the same page. */
type Node = Record<string, unknown>;

const organizationId = absoluteUrl("/#organization");
const websiteId = absoluteUrl("/#website");

const organization = (): Node => ({
  "@type": "Organization",
  "@id": organizationId,
  name: "FirstLook",
  url: absoluteUrl("/"),
  logo: absoluteUrl("/icon-512.png"),
  sameAs: [REPOSITORY],
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: CONTACT_EMAIL },
});

const website = (): Node => ({
  "@type": "WebSite",
  "@id": websiteId,
  name: "FirstLook",
  url: absoluteUrl("/"),
  inLanguage: "en",
  publisher: { "@id": organizationId },
});

/** The way from the home page to this one. The same list is shown above the heading. */
export function trail(page: SitePage): SitePage[] {
  if (page === HOME) return [HOME];
  return page.isGuide ? [HOME, GUIDES, page] : [HOME, page];
}

function webPage(page: SitePage): Node[] {
  const url = absoluteUrl(page.path);
  return [
    {
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: page.title,
      description: page.description,
      dateModified: page.updated,
      inLanguage: "en",
      isPartOf: { "@id": websiteId },
      breadcrumb: { "@id": `${url}#breadcrumb` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: trail(page).map(({ name, path }, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name,
        item: absoluteUrl(path),
      })),
    },
  ];
}

const graph = (...nodes: Node[]) => ({
  "@context": "https://schema.org",
  "@graph": [organization(), website(), ...nodes],
});

export const pageSchema = (page: SitePage) => graph(...webPage(page));

export const guideSchema = (page: SitePage) =>
  graph(...webPage(page), {
    "@type": "Article",
    "@id": `${absoluteUrl(page.path)}#article`,
    headline: page.name,
    description: page.description,
    dateModified: page.updated,
    inLanguage: "en",
    author: { "@id": organizationId },
    publisher: { "@id": organizationId },
    mainEntityOfPage: { "@id": `${absoluteUrl(page.path)}#webpage` },
  });

export const homeSchema = (questions: Question[]) =>
  graph(
    ...webPage(HOME),
    {
      "@type": "SoftwareApplication",
      "@id": absoluteUrl("/#app"),
      name: "FirstLook",
      url: absoluteUrl("/"),
      description: HOME.description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web browser",
      publisher: { "@id": organizationId },
      // The planned licence is not on sale, so it is not an offer.
      offers: { "@type": "Offer", price: "0", priceCurrency: "NGN" },
    },
    {
      "@type": "FAQPage",
      "@id": absoluteUrl("/#faq"),
      mainEntity: questions.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  );
