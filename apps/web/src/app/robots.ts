import type { MetadataRoute } from "next";

/** /p stays open to crawlers: they have to load a concept page to see its noindex rule. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/app", "/api", "/auth", "/setup"] } };
}
