import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Onboarding } from "@/components/app/onboarding";
import { Providers } from "@/components/app/providers";
import { getProfile } from "@/lib/server-api";

export const metadata: Metadata = { title: "Set up", robots: { index: false, follow: false } };

export default async function SetupPage() {
  const profile = await getProfile();
  if (!profile) redirect("/sign-in");
  if (profile.onboarded_at) redirect("/app");
  return (
    <Providers>
      <Onboarding profile={profile} />
    </Providers>
  );
}
