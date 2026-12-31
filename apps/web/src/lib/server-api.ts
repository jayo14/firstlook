import "server-only";

import { cookies, headers } from "next/headers";
import { cache } from "react";

import { readError } from "@/lib/api";
import { serverEnv } from "@/lib/env";
import type { Profile, PublicPreview } from "@/lib/types";

async function get<T>(path: string, extra: Record<string, string> = {}): Promise<T | null> {
  const env = serverEnv();
  const response = await fetch(`${env.apiUrl}${path}`, {
    cache: "no-store",
    headers: {
      "x-proxy-secret": env.proxySecret,
      "x-client-ip": (await headers()).get("x-client-ip") ?? "",
      ...extra,
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 401 || response.status === 404) return null;
  if (!response.ok) throw await readError(response);
  return (await response.json()) as T;
}

/** The signed-in person, or null. Cached for the length of one request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const jar = (await cookies()).toString();
  return jar ? get<Profile>("/me", { cookie: jar }) : null;
});

export const getPublicPreview = cache(async (slug: string): Promise<PublicPreview | null> => {
  return /^[a-z0-9-]{1,80}$/.test(slug) ? get<PublicPreview>(`/public/previews/${slug}`) : null;
});
