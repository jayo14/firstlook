import { cn } from "cn";

import type { Accent, Niche, PreviewContent } from "@/lib/types";

/** What the general page and the sector pages share. */

export type PreviewPhoto = { src: string; srcSet?: string; width: number; height: number };

/** The sector details can be left out, as the examples on the landing page do. */
type SectorDetails = Pick<
  PreviewContent,
  "sector" | "services" | "certifications" | "team" | "coverage" | "testimonials" | "action" | "whatsapp_message"
>;
export type PageContent = Omit<
  PreviewContent,
  "photo_ids" | "unreviewed" | "audit" | "show_before" | keyof SectorDetails
> &
  Partial<SectorDetails>;

export type PreviewPageProps = {
  template: Niche;
  businessName: string;
  area: string;
  phone: string | null;
  email?: string | null;
  instagram?: string | null;
  isConcept: boolean;
  content: PageContent;
  photos: PreviewPhoto[];
  /** Set when the page is shown inside another one, which already has its own main heading. */
  embedded?: boolean;
  /** Show the example services of a concept. A live site never has them. */
  showSamples?: boolean;
};

export const ACCENT_COLORS: Record<Accent, { solid: string; soft: string }> = {
  rust: { solid: "#8c3b1c", soft: "#f1e8e2" },
  forest: { solid: "#2c4a3b", soft: "#e6ece7" },
  ink: { solid: "#26282d", soft: "#ebebea" },
  plum: { solid: "#5a2a3e", soft: "#f0e7ea" },
};

export type Contact = { href: string; label: string; short: string };

/** The best way to reach this business, or null when none is known yet. */
export function contactFor({
  phone,
  email,
  instagram,
  message,
}: Pick<PreviewPageProps, "phone" | "email" | "instagram"> & { message?: string }): Contact | null {
  if (phone) {
    const text = message?.trim() ? `?text=${encodeURIComponent(message.trim())}` : "";
    return { href: `https://wa.me/${phone}${text}`, label: "on WhatsApp", short: "WhatsApp" };
  }
  if (email) return { href: `mailto:${email}`, label: "by email", short: "Email us" };
  if (instagram) return { href: `https://www.instagram.com/${instagram}/`, label: "on Instagram", short: "Instagram" };
  return null;
}

export function Photo({
  photo,
  alt,
  className,
  sizes,
  isFirst = false,
}: {
  photo: PreviewPhoto;
  alt: string;
  className?: string;
  sizes: string;
  /** The photo at the top loads before everything else, and the others wait until they are near. */
  isFirst?: boolean;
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
      loading={isFirst ? "eager" : "lazy"}
      fetchPriority={isFirst ? "high" : "auto"}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}
