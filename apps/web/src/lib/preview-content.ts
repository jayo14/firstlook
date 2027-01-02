import type { PreviewContent, Sector } from "@/lib/types";

const isFilled = (row: object) => Object.values(row).some((value) => typeof value === "string" && value.trim());

/** Blank rows are only a place to type. They are dropped before saving. */
export function withoutBlanks(content: PreviewContent): PreviewContent {
  return {
    ...content,
    features: content.features.filter((feature) => feature.trim()),
    items: content.items.filter(isFilled),
    services: content.services.filter(isFilled),
    certifications: content.certifications.filter(isFilled),
    team: content.team.filter(isFilled),
    coverage: content.coverage.filter((place) => place.trim()),
    testimonials: content.testimonials.filter(isFilled),
    audit: content.audit && { ...content.audit, tips: content.audit.tips.filter((tip) => tip.trim()) },
  };
}

/** Examples, the button and its message belong to the sector they were made for. What the person typed stays. */
export function changeSector(content: PreviewContent, sector: Sector | null): PreviewContent {
  if (content.sector === sector) return content;
  return {
    ...content,
    sector,
    services: content.services.filter((service) => !service.is_sample),
    action: null,
    whatsapp_message: "",
  };
}
