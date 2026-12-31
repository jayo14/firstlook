"use client";

import { useRouter } from "next/navigation";

import { ProfileForm } from "@/components/app/profile-form";
import type { Profile } from "@/lib/types";

export function SetupForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  return <ProfileForm profile={profile} action="Open my workspace" onSaved={() => router.replace("/app")} />;
}
