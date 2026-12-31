/** Server settings. Read on first use, so a build does not need them. */
export function serverEnv(): { apiUrl: string; proxySecret: string } {
  const apiUrl = process.env.API_URL?.replace(/\/+$/, "");
  const proxySecret = process.env.API_PROXY_SECRET;
  if (!apiUrl || !proxySecret) throw new Error("Set API_URL and API_PROXY_SECRET");
  return { apiUrl, proxySecret };
}

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
