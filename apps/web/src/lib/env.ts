/** Server settings. Read on first use, so a build does not need them. */
export function serverEnv(): { apiUrl: string; proxySecret: string } {
  const apiUrl = process.env.API_URL?.replace(/\/+$/, "");
  const proxySecret = process.env.API_PROXY_SECRET;
  if (!apiUrl || !proxySecret) throw new Error("Set API_URL and API_PROXY_SECRET");
  return { apiUrl, proxySecret };
}

// Vercel sets the second one. It is the project's own production address, without https://.
const vercelAddress = process.env.VERCEL_PROJECT_PRODUCTION_URL;

/** The public address of this site. Used on the server only, for links in page metadata. */
export const siteUrl = process.env.SITE_URL ?? (vercelAddress ? `https://${vercelAddress}` : "http://localhost:3000");
