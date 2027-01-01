import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/app/auth-shell";
import { SignInForm } from "@/components/app/sign-in-form";
import { getProfile } from "@/lib/server-api";
import { PRIVACY, TERMS } from "@/lib/site";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Enter your email and FirstLook sends you a sign-in link.",
  robots: { index: false, follow: true },
};

export default async function SignInPage() {
  if (await getProfile()) redirect("/app");
  return (
    <AuthShell
      title="Sign in or start"
      intro="Enter your email and we will send a link. New accounts start the same way."
    >
      <SignInForm />
      <p className="text-[15px] leading-relaxed text-muted-foreground">
        By signing in you accept the{" "}
        <Link href={TERMS.path} className="text-foreground underline underline-offset-4">
          terms
        </Link>
        . See what we store on the{" "}
        <Link href={PRIVACY.path} className="text-foreground underline underline-offset-4">
          privacy page
        </Link>
        .
      </p>
    </AuthShell>
  );
}
