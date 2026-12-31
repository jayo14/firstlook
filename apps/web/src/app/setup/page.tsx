import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/app/auth-shell";
import { Providers } from "@/components/app/providers";
import { SetupForm } from "@/components/app/setup-form";
import { getProfile } from "@/lib/server-api";

export const metadata: Metadata = { title: "Set up" };

export default async function SetupPage() {
  const profile = await getProfile();
  if (!profile) redirect("/sign-in");
  if (profile.display_name) redirect("/app");
  return (
    <AuthShell title="Who is the pitch from?" intro="Your name goes at the end of every message you send.">
      <Providers>
        <SetupForm profile={profile} />
      </Providers>
    </AuthShell>
  );
}
