import type { MetadataRoute } from "next";

import { absoluteUrl, SITE_PAGES } from "@/lib/site";

// The address comes from the server's settings, so it is read when asked and not at build time.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  return SITE_PAGES.map(({ path, updated }) => ({ url: absoluteUrl(path), lastModified: updated }));
}
