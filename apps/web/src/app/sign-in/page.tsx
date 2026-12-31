import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/app/auth-shell";
import { SignInForm } from "@/components/app/sign-in-form";
import { getProfile } from "@/lib/server-api";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  if (await getProfile()) redirect("/app");
  return (
    <AuthShell
      title="Sign in or start"
      intro="Enter your email and we will send a link. New accounts start the same way."
    >
      <SignInForm />
    </AuthShell>
  );
}
